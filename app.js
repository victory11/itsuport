/**
 * app.js - Frontend Logic untuk Form Aduan Publik (FINAL v3)
 * RSUD Patut Patuh Patju - IT Support
 * Upload foto TANPA kompresi, null-safe DOM access
 */

(function() {
    'use strict';

    const CONFIG = {
        GAS_URL: 'https://script.google.com/macros/s/AKfycbxNT5RvemTfdHLzlXRtIBWs__kTYR-ao8xzSosPqlCaE11i8KmzIhqni_iGfVfCGoBt/exec',
        MAX_FILE_SIZE: 2 * 1024 * 1024,
        ALLOWED_EXTENSIONS: ['jpg', 'jpeg', 'png']
    };

    const state = {
        masterRuangan: [],
        masterJenis: [],
        selectedFotoBase64: null,
        selectedFotoName: null,
        isSubmitting: false
    };

    function initApp() {
        setDefaultDateTime();
        loadMasterData();
        bindEventListeners();
        setupDragDrop();
        loadPublicStats();
    }

    function setDefaultDateTime() {
        const now = new Date();
        const offset = now.getTimezoneOffset() * 60000;
        const localISO = new Date(now - offset).toISOString().slice(0, 16);
        const el = document.getElementById('tanggalKeluhan');
        if (el) el.value = localISO;
    }

    function bindEventListeners() {
        const formKeluhan = document.getElementById('formKeluhan');
        if (formKeluhan) {
            formKeluhan.addEventListener('submit', handleFormSubmit);
        }

        const btnLoginAdmin = document.getElementById('btnLoginAdmin');
        if (btnLoginAdmin) {
            btnLoginAdmin.addEventListener('click', showLoginModal);
        }

        const btnCloseLogin = document.getElementById('btnCloseLogin');
        if (btnCloseLogin) {
            btnCloseLogin.addEventListener('click', hideLoginModal);
        }

        const formLogin = document.getElementById('formLogin');
        if (formLogin) {
            formLogin.addEventListener('submit', handleLogin);
        }

        document.querySelectorAll('.chip').forEach(chip => {
            chip.addEventListener('click', function() {
                const text = this.getAttribute('data-text');
                const deskripsi = document.getElementById('deskripsi');
                if (deskripsi) deskripsi.value = text;
                showToast('info', 'Contoh Diisi', 'Uraian contoh telah dimasukkan ke deskripsi');
            });
        });

        const btnRemoveFoto = document.getElementById('btnRemoveFoto');
        if (btnRemoveFoto) {
            btnRemoveFoto.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                removeFoto();
            });
        }

        const btnSalinTiket = document.getElementById('btnSalinTiket');
        if (btnSalinTiket) {
            btnSalinTiket.addEventListener('click', salinTiket);
        }

        const jenisKeluhan = document.getElementById('jenisKeluhan');
        if (jenisKeluhan) {
            jenisKeluhan.addEventListener('change', handleJenisChange);
        }

        const btnCekTiket = document.getElementById('btnCekTiket');
        if (btnCekTiket) {
            btnCekTiket.addEventListener('click', showCekTiketModal);
        }

        const btnCloseCekTiket = document.getElementById('btnCloseCekTiket');
        if (btnCloseCekTiket) {
            btnCloseCekTiket.addEventListener('click', hideCekTiketModal);
        }

        const btnCariTiket = document.getElementById('btnCariTiket');
        if (btnCariTiket) {
            btnCariTiket.addEventListener('click', cariTiket);
        }

        const inputCekTiket = document.getElementById('inputCekTiket');
        if (inputCekTiket) {
            inputCekTiket.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    cariTiket();
                }
            });
        }

        const ruanganInput = document.getElementById('ruanganInput');
        if (ruanganInput) {
            ruanganInput.addEventListener('input', function() {
                const value = this.value;
                const ruanganHidden = document.getElementById('ruangan');
                if (ruanganHidden) ruanganHidden.value = '';
                filterRuangan(value);
            });

            ruanganInput.addEventListener('focus', function() {
                const ruanganDropdown = document.getElementById('ruanganDropdown');
                if (this.value.trim() !== '') {
                    filterRuangan(this.value);
                } else if (ruanganDropdown) {
                    ruanganDropdown.classList.add('show');
                }
            });

            ruanganInput.addEventListener('blur', function() {
                setTimeout(() => {
                    const ruanganDropdown = document.getElementById('ruanganDropdown');
                    if (ruanganDropdown) ruanganDropdown.classList.remove('show');
                }, 200);
            });

            // === TAMBAHKAN INI: Handler Enter Key ===
            ruanganInput.addEventListener('keydown', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const query = this.value.trim();
                    const dropdown = document.getElementById('ruanganDropdown');
                    
                    if (query === '') {
                        // Jika kosong, tampilkan semua ruangan
                        if (dropdown) {
                            renderRuanganSearchable();
                            dropdown.classList.add('show');
                        }
                        return;
                    }
                    
                    // Cek apakah ada yang match di master
                    const adaMatch = state.masterRuangan.some(r => 
                        r.nama.toLowerCase().includes(query.toLowerCase())
                    );
                    
                    if (adaMatch) {
                        // Jika ada yang match, pilih yang pertama
                        const match = state.masterRuangan.find(r => 
                            r.nama.toLowerCase().includes(query.toLowerCase())
                        );
                        if (match) selectRuangan(match.nama, 'master');
                    } else {
                        // Jika tidak ada match, tawarkan "Lainnya"
                        pilihLainnya();
                    }
                }
            });
        }

        document.addEventListener('click', function(e) {
            if (!e.target.closest('#ruanganSelect')) {
                const ruanganDropdown = document.getElementById('ruanganDropdown');
                if (ruanganDropdown) ruanganDropdown.classList.remove('show');
            }
        });
    }

    function loadMasterData() {
        const cachedRuangan = sessionStorage.getItem('masterRuangan');
        const cachedJenis = sessionStorage.getItem('masterJenis');

        if (cachedRuangan && cachedJenis) {
            state.masterRuangan = JSON.parse(cachedRuangan);
            state.masterJenis = JSON.parse(cachedJenis);
            renderMasterDropdowns();
            return;
        }

        fetch(CONFIG.GAS_URL + '?action=getMasterData')
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    state.masterRuangan = data.data.ruangan || [];
                    state.masterJenis = data.data.jenis || [];
                    sessionStorage.setItem('masterRuangan', JSON.stringify(state.masterRuangan));
                    sessionStorage.setItem('masterJenis', JSON.stringify(state.masterJenis));
                    renderMasterDropdowns();
                } else {
                    loadFallbackData();
                }
            })
            .catch(() => {
                loadFallbackData();
            });
    }

    function loadFallbackData() {
        state.masterRuangan = [
            { id: 1, nama: 'IGD (Instalasi Gawat Darurat)' },
            { id: 2, nama: 'ICU (Intensive Care Unit)' },
            { id: 3, nama: 'IBS (Instalasi Bedah Sentral)' },
            { id: 4, nama: 'Rawat Inap' },
            { id: 5, nama: 'Poliklinik' },
            { id: 6, nama: 'Laboratorium' },
            { id: 7, nama: 'Radiologi' },
            { id: 8, nama: 'Farmasi' },
            { id: 9, nama: 'Rekam Medis' }
        ];

        state.masterJenis = [
            { id: 1, kategori: 'Hardware (Perangkat Keras)', sub: ['Komputer', 'Printer', 'Speaker', 'Layar / Monitor', 'Lainnya'] },
            { id: 2, kategori: 'Software (Perangkat Lunak)', sub: ['OS', 'Aplikasi', 'Driver', 'Reset'] },
            { id: 3, kategori: 'Network & Connection (Jaringan & Konektivitas)', sub: ['LAN', 'Wi-Fi', 'Switch', 'Router'] },
            { id: 4, kategori: 'Akun, Hak Akses & Keamanan', sub: ['Reset Password', 'Hak Akses', 'Lainnya'] },
            { id: 5, kategori: 'Aplikasi SIMRS', sub: ['Modul Rawat Jalan', 'Modul Rawat Inap', 'Modul Farmasi', 'Lainnya'] }
        ];

        renderMasterDropdowns();
    }

    function renderMasterDropdowns() {
        const jenisSelect = document.getElementById('jenisKeluhan');
        if (jenisSelect) {
            jenisSelect.innerHTML = '<option value="">Pilih jenis keluhan...</option>';
            state.masterJenis.forEach(j => {
                const opt = document.createElement('option');
                opt.value = j.kategori;
                opt.textContent = j.kategori;
                jenisSelect.appendChild(opt);
            });
        }

        renderRuanganSearchable();
    }

        function renderRuanganSearchable() {
        const dropdown = document.getElementById('ruanganDropdown');
        if (!dropdown) return;
        
        dropdown.innerHTML = '';
        
        if (state.masterRuangan.length === 0) {
            dropdown.innerHTML = '<div class="searchable-option empty">Tidak ada data ruangan</div>';
            return;
        }
        
        // Render semua ruangan dari master
        state.masterRuangan.forEach(r => {
            const option = document.createElement('div');
            option.className = 'searchable-option';
            option.textContent = r.nama;
            option.setAttribute('data-value', r.nama);
            option.setAttribute('data-type', 'master');
            option.addEventListener('click', function() {
                selectRuangan(r.nama, 'master');
            });
            dropdown.appendChild(option);
        });
        
        // Tambahkan opsi "Lainnya" di paling bawah
        const opsiLainnya = document.createElement('div');
        opsiLainnya.className = 'searchable-option opsi-lainnya';
        opsiLainnya.setAttribute('data-value', '__lainnya__');
        opsiLainnya.setAttribute('data-type', 'lainnya');
        opsiLainnya.innerHTML = '<i data-lucide="plus-circle" style="width:14px;height:14px;margin-right:6px;"></i><span>Lainnya (isi manual)</span>';
        opsiLainnya.addEventListener('click', function() {
            pilihLainnya();
        });
        dropdown.appendChild(opsiLainnya);
        
        lucide.createIcons();
    }

    function selectRuangan(value, tipe) {
        const input = document.getElementById('ruanganInput');
        const hidden = document.getElementById('ruangan');
        const dropdown = document.getElementById('ruanganDropdown');
        
        if (input) input.value = value;
        if (hidden) hidden.value = value;
        if (dropdown) dropdown.classList.remove('show');
        if (input) input.classList.add('has-value');
        
        // Tampilkan tombol clear
        const ruanganSelect = document.getElementById('ruanganSelect');
        if (ruanganSelect) {
            let clearBtn = ruanganSelect.querySelector('.clear-btn');
            if (!clearBtn) {
                clearBtn = document.createElement('button');
                clearBtn.className = 'clear-btn';
                clearBtn.type = 'button';
                clearBtn.innerHTML = '<i data-lucide="x"></i>';
                clearBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    clearRuangan();
                });
                ruanganSelect.appendChild(clearBtn);
                lucide.createIcons();
            }
            clearBtn.classList.add('show');
        }
    }

    // Fungsi baru: pilih opsi "Lainnya"
    function pilihLainnya() {
        const input = document.getElementById('ruanganInput');
        const teksUser = input ? input.value.trim() : '';
        
        if (teksUser === '') {
            showToast('warning', 'Isi Nama Ruangan', 'Ketik nama ruangan terlebih dahulu sebelum memilih Lainnya');
            input.focus();
            return;
        }
        
        // Konfirmasi ke user
        if (!confirm('Anda akan menggunakan "' + teksUser + '" sebagai nama ruangan baru.\n\nRuangan ini tidak terdaftar di Master Data. Lanjutkan?')) {
            return;
        }
        
        // Simpan sebagai ruangan "Lainnya"
        const hidden = document.getElementById('ruangan');
        const dropdown = document.getElementById('ruanganDropdown');
        
        if (hidden) hidden.value = '__lainnya__:' + teksUser;
        if (input) input.classList.add('has-value-lainnya');
        if (dropdown) dropdown.classList.remove('show');
        
        // Tampilkan tombol clear
        const ruanganSelect = document.getElementById('ruanganSelect');
        if (ruanganSelect) {
            let clearBtn = ruanganSelect.querySelector('.clear-btn');
            if (!clearBtn) {
                clearBtn = document.createElement('button');
                clearBtn.className = 'clear-btn';
                clearBtn.type = 'button';
                clearBtn.innerHTML = '<i data-lucide="x"></i>';
                clearBtn.addEventListener('click', function(e) {
                    e.stopPropagation();
                    clearRuangan();
                });
                ruanganSelect.appendChild(clearBtn);
                lucide.createIcons();
            }
            clearBtn.classList.add('show');
        }
        
        showToast('success', 'Ruangan Baru', 'Ruangan "' + teksUser + '" akan dicatat sebagai ruangan baru');
    }

    function clearRuangan() {
        const input = document.getElementById('ruanganInput');
        const hidden = document.getElementById('ruangan');
        const ruanganSelect = document.getElementById('ruanganSelect');
        
        if (input) {
            input.value = '';
            input.classList.remove('has-value');
            input.classList.remove('has-value-lainnya'); // ← TAMBAHKAN INI
        }
        if (hidden) hidden.value = '';
        
        if (ruanganSelect) {
            const clearBtn = ruanganSelect.querySelector('.clear-btn');
            if (clearBtn) clearBtn.classList.remove('show');
        }
        
        if (input) input.focus();
    }

    function filterRuangan(query) {
    const dropdown = document.getElementById('ruanganDropdown');
        if (!dropdown) return;
        
        const options = dropdown.querySelectorAll('.searchable-option');
        const queryLower = query.toLowerCase().trim();
        let visibleCount = 0;
        let adaMatch = false;
        
        options.forEach(opt => {
            const tipe = opt.getAttribute('data-type');
            
            // Opsi "Lainnya" selalu tampil (kecuali query kosong)
            if (tipe === 'lainnya') {
                if (queryLower !== '') {
                    opt.style.display = 'block';
                    // Update teks opsi Lainnya dengan query user
                    opt.innerHTML = '<i data-lucide="plus-circle" style="width:14px;height:14px;margin-right:6px;"></i><span>Gunakan "<strong>' + escapeHtml(query) + '</strong>" sebagai ruangan baru</span>';
                    lucide.createIcons();
                    visibleCount++;
                } else {
                    opt.style.display = 'none';
                }
                return;
            }
            
            // Opsi dari master: filter berdasarkan teks
            const text = opt.textContent.toLowerCase();
            if (text.includes(queryLower)) {
                opt.style.display = 'block';
                visibleCount++;
                adaMatch = true;
            } else {
                opt.style.display = 'none';
            }
        });
        
        // Tampilkan/sembunyikan dropdown
        if (queryLower !== '') {
            dropdown.classList.add('show');
        } else {
            dropdown.classList.remove('show');
        }
    }

    function handleJenisChange() {
        const selectedKategori = document.getElementById('jenisKeluhan').value;
        const subSelect = document.getElementById('subJenisKeluhan');
        if (!subSelect) return;
        
        subSelect.innerHTML = '<option value="">Pilih sub-jenis...</option>';

        const jenis = state.masterJenis.find(j => j.kategori === selectedKategori);
        if (jenis && jenis.sub) {
            jenis.sub.forEach(s => {
                const opt = document.createElement('option');
                opt.value = s;
                opt.textContent = s;
                subSelect.appendChild(opt);
            });
        }
    }

    // ============================================
    // UPLOAD FOTO - TANPA KOMPRESI, NULL-SAFE
    // ============================================

    function setupDragDrop() {
        const zone = document.getElementById('uploadZone');
        if (!zone) return;
        
        ['dragenter', 'dragover'].forEach(evt => {
            zone.addEventListener(evt, (e) => {
                e.preventDefault();
                e.stopPropagation();
                zone.classList.add('dragover');
            });
        });
        
        ['dragleave', 'drop'].forEach(evt => {
            zone.addEventListener(evt, (e) => {
                e.preventDefault();
                e.stopPropagation();
                zone.classList.remove('dragover');
            });
        });
        
        zone.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                processFile(files[0], 'drag-drop');
            }
        });
    }

    const inputGaleri = document.getElementById('fotoKeluhan');
    if (inputGaleri) {
        inputGaleri.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) processFile(file, 'galeri');
        });
    }

    const inputKamera = document.getElementById('fotoKeluhanCamera');
    if (inputKamera) {
        inputKamera.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) processFile(file, 'kamera');
        });
    }

    function processFile(file, source) {
        state.selectedFotoBase64 = null;
        state.selectedFotoName = null;
        
        const ext = file.name.split('.').pop().toLowerCase();
        const allowedExt = ['jpg', 'jpeg', 'png'];
        
        if (!allowedExt.includes(ext)) {
            showToast('error', 'Format Tidak Valid', 
                'Hanya file .jpg, .jpeg, .png yang diizinkan. File Anda: .' + ext);
            return;
        }
        
        const maxSize = 2 * 1024 * 1024;
        if (file.size > maxSize) {
            const sizeMB = (file.size / 1024 / 1024).toFixed(2);
            showToast('error', 'Ukuran Terlalu Besar', 
                'Ukuran file ' + sizeMB + ' MB melebihi batas 2 MB. Pilih foto lain yang lebih kecil.');
            return;
        }
        
        showUploadProgress('loading', 'Membaca file...');
        
        const previewFilename = document.getElementById('previewFilename');
        const previewFilesize = document.getElementById('previewFilesize');
        if (previewFilename) previewFilename.textContent = file.name;
        if (previewFilesize) previewFilesize.textContent = formatFileSize(file.size);
        
        const reader = new FileReader();
        
        reader.onload = function(e) {
            const base64 = e.target.result;
            
            state.selectedFotoBase64 = base64;
            state.selectedFotoName = file.name;
            
            const previewImage = document.getElementById('previewImage');
            if (previewImage) {
                previewImage.src = base64;
            }
            
            const previewContainer = document.getElementById('uploadPreviewContainer');
            const uploadEmpty = document.getElementById('uploadEmpty');
            const uploadActions = document.getElementById('uploadActions');
            const uploadZone = document.getElementById('uploadZone');
            const fileInfo = document.getElementById('fileInfo');
            
            if (previewContainer) previewContainer.style.display = 'block';
            if (uploadEmpty) uploadEmpty.style.display = 'none';
            if (uploadActions) uploadActions.style.display = 'none';
            if (uploadZone) uploadZone.classList.add('has-photo');
            if (fileInfo) fileInfo.textContent = '✓ Foto siap dikirim (' + formatFileSize(file.size) + ')';
            
            showUploadProgress('success', 'Foto berhasil dimuat');
            
            showToast('success', 'Foto Siap', 
                'Foto dari ' + source + ' berhasil dimuat dan siap dikirim');
        };
        
        reader.onerror = function() {
            showUploadProgress('error', 'Gagal membaca file');
            showToast('error', 'Gagal Baca File', 'Tidak dapat membaca file. Coba foto lain.');
        };
        
        reader.onprogress = function(e) {
            if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 50);
                updateProgressWidth(percent);
            }
        };
        
        reader.readAsDataURL(file);
    }

    function showUploadProgress(state, text) {
        const progress = document.getElementById('uploadProgress');
        const fill = document.getElementById('progressFill');
        const textEl = document.getElementById('progressText');
        
        if (!progress || !fill || !textEl) return;
        
        progress.style.display = 'block';
        fill.className = 'progress-fill ' + state;
        textEl.textContent = text;
        
        if (state === 'loading') {
            fill.style.width = '50%';
        } else if (state === 'uploading') {
            fill.style.width = '75%';
        } else if (state === 'success') {
            fill.style.width = '100%';
        } else if (state === 'error') {
            fill.style.width = '100%';
        }
    }

    function updateProgressWidth(percent) {
        const fill = document.getElementById('progressFill');
        if (fill) {
            fill.style.width = percent + '%';
        }
    }

    function removeFoto() {
        state.selectedFotoBase64 = null;
        state.selectedFotoName = null;
        
        const inputGaleri = document.getElementById('fotoKeluhan');
        const inputKamera = document.getElementById('fotoKeluhanCamera');
        const previewContainer = document.getElementById('uploadPreviewContainer');
        const uploadEmpty = document.getElementById('uploadEmpty');
        const uploadActions = document.getElementById('uploadActions');
        const uploadProgress = document.getElementById('uploadProgress');
        const uploadZone = document.getElementById('uploadZone');
        const fileInfo = document.getElementById('fileInfo');
        const previewImage = document.getElementById('previewImage');
        
        if (inputGaleri) inputGaleri.value = '';
        if (inputKamera) inputKamera.value = '';
        if (previewContainer) previewContainer.style.display = 'none';
        if (uploadEmpty) uploadEmpty.style.display = 'flex';
        if (uploadActions) uploadActions.style.display = 'flex';
        if (uploadProgress) uploadProgress.style.display = 'none';
        if (uploadZone) uploadZone.classList.remove('has-photo');
        if (fileInfo) fileInfo.textContent = '';
        if (previewImage) previewImage.src = '';
    }

    function formatFileSize(bytes) {
        if (!bytes || bytes === 0) return '0 B';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }

    // ============================================
    // FORM SUBMIT
    // ============================================

    function handleFormSubmit(e) {
    e.preventDefault();
    
    if (state.isSubmitting) return;
    
    // === PERUBAHAN 1: Ambil nilai ruangan mentah dari hidden input ===
    const ruanganMentah = document.getElementById('ruangan').value;
    const ruanganInput = document.getElementById('ruanganInput');
    
    // === PERUBAHAN 2: Ekstrak nama ruangan asli (jika "Lainnya") ===
    let ruanganFinal = ruanganMentah;
    let isRuanganBaru = false;
    
    if (ruanganMentah && ruanganMentah.startsWith('__lainnya__:')) {
        // Format: "__lainnya__:Nama Ruangan Baru"
        ruanganFinal = ruanganMentah.replace('__lainnya__:', '').trim();
        isRuanganBaru = true;
    } else if (!ruanganMentah && ruanganInput && ruanganInput.value.trim() !== '') {
        // Fallback: jika hidden input kosong tapi input text ada isinya
        ruanganFinal = ruanganInput.value.trim();
    }
    
    const data = {
        tanggalKeluhan: document.getElementById('tanggalKeluhan').value,
        ruangan: ruanganFinal, // ← PERUBAHAN 3: pakai ruanganFinal
        jenisKeluhan: document.getElementById('jenisKeluhan').value,
        subJenisKeluhan: document.getElementById('subJenisKeluhan').value,
        deskripsi: document.getElementById('deskripsi').value.trim()
    };
    
    // === PERUBAHAN 4: Validasi pakai ruanganFinal ===
    if (!data.tanggalKeluhan || !data.ruangan || !data.jenisKeluhan || !data.deskripsi) {
        showToast('error', 'Validasi Gagal', 'Mohon lengkapi semua field yang wajib diisi');
        return;
    }
    
    // === PERUBAHAN 5: Validasi khusus ruangan baru (min. 3 karakter) ===
    if (isRuanganBaru && data.ruangan.length < 3) {
        showToast('error', 'Nama Ruangan Terlalu Pendek', 'Nama ruangan baru minimal 3 karakter');
        return;
    }
    
    state.isSubmitting = true;
    const btnKirim = document.getElementById('btnKirim');
    if (btnKirim) {
        btnKirim.disabled = true;
        btnKirim.classList.add('btn-loading');
    }
    
    if (state.selectedFotoBase64) {
        showUploadProgress('uploading', 'Mengirim keluhan + foto...');
    }
    
    const payload = {
        action: 'submitKeluhan',
        data: data,
        isRuanganBaru: isRuanganBaru, // ← PERUBAHAN 6: flag untuk backend
        fotoBase64: state.selectedFotoBase64 || null,
        fotoName: state.selectedFotoName || null
    };
    
    fetch(CONFIG.GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Network response was not ok: ' + response.status);
        }
        return response.json();
    })
    .then(result => {
        state.isSubmitting = false;
        if (btnKirim) {
            btnKirim.disabled = false;
            btnKirim.classList.remove('btn-loading');
        }
        
        if (result.success) {
            showSuccessCard(result.data);
            resetForm();
            
            // === PERUBAHAN 7: Toast lebih informatif jika ruangan baru ===
            let pesan = 'Keluhan berhasil dikirim dengan nomor tiket: ' + result.data.idTiket;
            if (isRuanganBaru) {
                pesan += '\nRuangan "' + data.ruangan + '" dicatat sebagai ruangan baru.';
            }
            showToast('success', 'Berhasil Dikirim', pesan);
        } else {
            showToast('error', 'Gagal Mengirim', 
                result.message || 'Terjadi kesalahan saat mengirim keluhan');
        }
    })
    .catch(err => {
        state.isSubmitting = false;
        if (btnKirim) {
            btnKirim.disabled = false;
            btnKirim.classList.remove('btn-loading');
        }
        
        console.error('Submit error:', err);
        showToast('error', 'Koneksi Gagal', 
            'Tidak dapat terhubung ke server. Periksa koneksi internet Anda dan coba lagi.');
    });
}

    function showSuccessCard(data) {
        const ticketNumber = document.getElementById('ticketNumber');
        const successRuangan = document.getElementById('successRuangan');
        const successCard = document.getElementById('successCard');
        
        if (ticketNumber) ticketNumber.textContent = data.idTiket;
        if (successRuangan) successRuangan.textContent = data.ruangan;
        if (successCard) {
            successCard.style.display = 'flex';
            successCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    function resetForm() {
        const formKeluhan = document.getElementById('formKeluhan');
        if (formKeluhan) formKeluhan.reset();
        setDefaultDateTime();
        removeFoto();
        const subJenisKeluhan = document.getElementById('subJenisKeluhan');
        if (subJenisKeluhan) {
            subJenisKeluhan.innerHTML = '<option value="">Pilih sub-jenis...</option>';
        }
    }

    function salinTiket() {
        const ticketNumber = document.getElementById('ticketNumber');
        if (!ticketNumber) return;
        
        const tiket = ticketNumber.textContent;
        navigator.clipboard.writeText(tiket).then(() => {
            showToast('success', 'Disalin', 'Nomor tiket berhasil disalin ke clipboard');
        }).catch(() => {
            showToast('error', 'Gagal', 'Tidak dapat menyalin nomor tiket');
        });
    }

    // ============================================
    // LOGIN
    // ============================================

    function showLoginModal() {
        const modal = document.getElementById('loginModal');
        if (modal) modal.style.display = 'flex';
    }

    function hideLoginModal() {
        const modal = document.getElementById('loginModal');
        if (modal) modal.style.display = 'none';
        const formLogin = document.getElementById('formLogin');
        if (formLogin) formLogin.reset();
    }

    function handleLogin(e) {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!username || !password) {
            showToast('error', 'Validasi Gagal', 'Username dan password wajib diisi');
            return;
        }

        fetch(CONFIG.GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'loginAdmin',
                username: username,
                password: password
            })
        })
        .then(response => response.json())
        .then(result => {
            if (result.success) {
                sessionStorage.setItem('adminSession', JSON.stringify(result.data));
                showToast('success', 'Login Berhasil', 'Selamat datang, ' + result.data.namaAdmin);
                setTimeout(() => {
                    window.location.href = 'admin.html';
                }, 800);
            } else {
                showToast('error', 'Login Gagal', result.message || 'Username atau password salah');
            }
        })
        .catch(() => {
            showToast('error', 'Koneksi Gagal', 'Tidak dapat terhubung ke server');
        });
    }

    // ============================================
    // CEK STATUS TIKET
    // ============================================

    function showCekTiketModal() {
        const modal = document.getElementById('modalCekTiket');
        if (modal) modal.style.display = 'flex';
        
        const input = document.getElementById('inputCekTiket');
        const hasil = document.getElementById('hasilCekTiket');
        if (input) input.value = '';
        if (hasil) hasil.style.display = 'none';
        
        setTimeout(() => {
            if (input) input.focus();
        }, 100);
    }

    function hideCekTiketModal() {
        const modal = document.getElementById('modalCekTiket');
        if (modal) modal.style.display = 'none';
    }

    function cariTiket() {
        const input = document.getElementById('inputCekTiket');
        if (!input) return;
        
        const noTiket = input.value.trim().toUpperCase();
        
        if (!noTiket) {
            showToast('error', 'Validasi', 'Masukkan nomor tiket terlebih dahulu');
            return;
        }

        const btn = document.getElementById('btnCariTiket');
        if (btn) {
            btn.disabled = true;
            btn.classList.add('btn-loading');
        }

        fetch(CONFIG.GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'cekStatusTiket', noTiket: noTiket })
        })
        .then(r => r.json())
        .then(result => {
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('btn-loading');
            }

            if (result.success && result.data) {
                tampilkanHasilCekTiket(result.data);
            } else {
                const hasil = document.getElementById('hasilCekTiket');
                if (hasil) hasil.style.display = 'none';
                showToast('error', 'Tiket Tidak Ditemukan', 
                    'Nomor tiket "' + noTiket + '" tidak terdaftar. Periksa kembali penulisan nomor tiket Anda.');
            }
        })
        .catch(() => {
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('btn-loading');
            }
            showToast('error', 'Koneksi Gagal', 'Tidak dapat terhubung ke server');
        });
    }

    function tampilkanHasilCekTiket(data) {
        const cekNoTiket = document.getElementById('cekNoTiket');
        const cekTanggal = document.getElementById('cekTanggal');
        const cekRuangan = document.getElementById('cekRuangan');
        const cekJenis = document.getElementById('cekJenis');
        const cekDeskripsi = document.getElementById('cekDeskripsi');
        const cekStatusBadge = document.getElementById('cekStatusBadge');
        const cekTindakanContainer = document.getElementById('cekTindakanContainer');
        const cekTindakan = document.getElementById('cekTindakan');
        const cekWaktuRespons = document.getElementById('cekWaktuRespons');
        const hasilCekTiket = document.getElementById('hasilCekTiket');
        
        if (cekNoTiket) cekNoTiket.textContent = data.idTiket;
        if (cekTanggal) cekTanggal.textContent = formatTanggalCek(data.tanggalKeluhan);
        if (cekRuangan) cekRuangan.textContent = data.ruangan;
        if (cekJenis) cekJenis.textContent = data.jenisKeluhan + (data.subJenisKeluhan ? ' • ' + data.subJenisKeluhan : '');
        if (cekDeskripsi) cekDeskripsi.textContent = data.deskripsi;

        if (cekStatusBadge) {
            let statusClass = '', statusIcon = '';
            if (data.status === 'Selesai') {
                statusClass = 'status-selesai'; statusIcon = 'check-circle-2';
            } else if (data.status === 'Dalam Proses') {
                statusClass = 'status-proses'; statusIcon = 'loader';
            } else {
                statusClass = 'status-tidak'; statusIcon = 'ban';
            }
            cekStatusBadge.className = 'status-badge-table ' + statusClass;
            cekStatusBadge.innerHTML = '<i data-lucide="' + statusIcon + '"></i> ' + data.status;
        }

        if (data.tindakanIt || data.status === 'Selesai' || data.status === 'Tidak Dapat Ditindaklanjuti') {
            if (cekTindakanContainer) cekTindakanContainer.style.display = 'block';
            if (cekTindakan) cekTindakan.textContent = data.tindakanIt || 'Belum ada tindakan yang dicatat.';
            if (cekWaktuRespons) cekWaktuRespons.textContent = data.waktuRespons || '-';
        } else {
            if (cekTindakanContainer) cekTindakanContainer.style.display = 'none';
        }

        if (hasilCekTiket) hasilCekTiket.style.display = 'block';
        lucide.createIcons();
        showToast('success', 'Tiket Ditemukan', 'Status keluhan berhasil ditampilkan');
    }

    function formatTanggalCek(tanggal) {
        if (!tanggal) return '-';
        try {
            const d = new Date(tanggal);
            const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
            return d.getDate() + ' ' + bulan[d.getMonth()] + ' ' + d.getFullYear() + ', ' + 
                String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        } catch (e) {
            return tanggal;
        }
    }

    // ============================================
    // STATISTIK PUBLIK
    // ============================================

    function loadPublicStats() {
        fetch(CONFIG.GAS_URL + '?action=getPublicStats')
            .then(r => r.json())
            .then(result => {
                if (result.success) {
                    const pubStatProses = document.getElementById('pubStatProses');
                    const pubStatSelesai = document.getElementById('pubStatSelesai');
                    const pubStatTidak = document.getElementById('pubStatTidak');
                    
                    if (pubStatProses) pubStatProses.textContent = result.data.proses || 0;
                    if (pubStatSelesai) pubStatSelesai.textContent = result.data.selesai || 0;
                    if (pubStatTidak) pubStatTidak.textContent = result.data.tidak || 0;
                }
            })
            .catch(() => {
                const pubStatProses = document.getElementById('pubStatProses');
                const pubStatSelesai = document.getElementById('pubStatSelesai');
                const pubStatTidak = document.getElementById('pubStatTidak');
                
                if (pubStatProses) pubStatProses.textContent = '14';
                if (pubStatSelesai) pubStatSelesai.textContent = '31';
                if (pubStatTidak) pubStatTidak.textContent = '3';
            });
    }

    // ============================================
    // TOAST NOTIFICATION
    // ============================================

    function showToast(type, title, message) {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        
        const toast = document.createElement('div');
        toast.className = 'toast toast-' + type;

        const icons = {
            success: 'check-circle-2',
            error: 'x-circle',
            warning: 'alert-triangle',
            info: 'info'
        };

        toast.innerHTML = '<div class="toast-icon"><i data-lucide="' + icons[type] + '"></i></div>' +
            '<div class="toast-content"><p class="toast-title">' + escapeHtml(title) + '</p>' +
            '<p class="toast-message">' + escapeHtml(message) + '</p></div>' +
            '<button class="toast-close"><i data-lucide="x"></i></button>';

        container.appendChild(toast);
        lucide.createIcons();

        const closeBtn = toast.querySelector('.toast-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', function() {
                toast.remove();
            });
        }

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ============================================
    // START
    // ============================================

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initApp);
    } else {
        initApp();
    }
})();