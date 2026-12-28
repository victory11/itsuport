/**
 * adminApp.js - Frontend Logic Admin Dashboard (FINAL v4)
 * RSUD Patut Patuh Patju - IT Support
 * Fix: Hamburger menu berfungsi + Layout responsif
 */

(function() {
    'use strict';

    const CONFIG = {
        GAS_URL: 'https://script.google.com/macros/s/AKfycbxNT5RvemTfdHLzlXRtIBWs__kTYR-ao8xzSosPqlCaE11i8KmzIhqni_iGfVfCGoBt/exec'
    };

    const state = {
        keluhanList: [],
        filteredList: [],
        currentFilter: 'semua',
        currentSearch: '',
        selectedTiket: null,
        masterData: { admin: [], ruangan: [], jenis: [] },
        masterType: null,
        isSubmitting: false,
        currentPage: 1,
        itemsPerPage: 10,
        // === TAMBAHKAN STATE LAPORAN ===
        laporanFilter: {
            tanggalMulai: '',
            tanggalAkhir: '',
            status: 'semua',
            ruangan: 'semua'
        },
        laporanFiltered: []
    };

    function initAdminApp() {
        checkSession();
        bindEventListeners();
        loadDashboardData();
    }

    function checkSession() {
        const session = sessionStorage.getItem('adminSession');
        if (!session) {
            window.location.href = 'index.html';
            return;
        }
        const admin = JSON.parse(session);
        const userName = document.getElementById('userName');
        const userAvatar = document.getElementById('userAvatar');
        if (userName) userName.textContent = admin.namaAdmin;
        if (userAvatar) userAvatar.textContent = getInitials(admin.namaAdmin);
    }

    function getInitials(name) {
        return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    }

    function bindEventListeners() {
        // === HAMBURGER MENU - PASTIKAN TER-BIND ===
        const btnToggleSidebar = document.getElementById('btnToggleSidebar');
        if (btnToggleSidebar) {
            btnToggleSidebar.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                toggleSidebar();
            });
            console.log('✓ Hamburger button bound');
        } else {
            console.error('✗ btnToggleSidebar not found!');
        }

        // Sidebar overlay
        const sidebarOverlay = document.getElementById('sidebarOverlay');
        if (sidebarOverlay) {
            sidebarOverlay.addEventListener('click', function() {
                closeSidebar();
            });
        }

        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', function(e) {
                e.preventDefault();
                const section = this.getAttribute('data-section');
                switchSection(section);
                closeSidebar();
            });
        });

        // Filter buttons
        document.querySelectorAll('.btn-filter').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.btn-filter').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                state.currentFilter = this.getAttribute('data-filter');
                applyFilterAndSearch();
            });
        });

        // Search
        const searchKeluhan = document.getElementById('searchKeluhan');
        if (searchKeluhan) {
            searchKeluhan.addEventListener('input', function() {
                state.currentSearch = this.value.toLowerCase();
                applyFilterAndSearch();
            });
        }

        const perPageSelect = document.getElementById('perPageSelect');
            if (perPageSelect) {
                perPageSelect.addEventListener('change', function() {
                    const newPerPage = parseInt(this.value);
                    if (!isNaN(newPerPage) && newPerPage > 0) {
                        state.itemsPerPage = newPerPage;
                        state.currentPage = 1;
                        renderTableKeluhan();
                    }
                });
            }

        // Logout
        const btnLogout = document.getElementById('btnLogout');
        if (btnLogout) {
            btnLogout.addEventListener('click', handleLogout);
        }

        // Modal Tindak Lanjut
        const btnCloseTindakLanjut = document.getElementById('btnCloseTindakLanjut');
        if (btnCloseTindakLanjut) {
            btnCloseTindakLanjut.addEventListener('click', closeTindakLanjutModal);
        }

        const btnBatalTl = document.getElementById('btnBatalTl');
        if (btnBatalTl) {
            btnBatalTl.addEventListener('click', closeTindakLanjutModal);
        }

        const formTindakLanjut = document.getElementById('formTindakLanjut');
        if (formTindakLanjut) {
            formTindakLanjut.addEventListener('submit', handleSimpanTindakLanjut);
        }

        // Status radio
        document.querySelectorAll('.status-radio').forEach(radio => {
            radio.addEventListener('click', function() {
                document.querySelectorAll('.status-radio').forEach(r => r.classList.remove('selected'));
                this.classList.add('selected');
                const input = this.querySelector('input');
                if (input) input.checked = true;
            });
        });

        // Master Data - Tambah
        document.querySelectorAll('[data-master]').forEach(btn => {
            btn.addEventListener('click', function() {
                const type = this.getAttribute('data-master');
                openMasterModal(type);
            });
        });

        // Modal Master - Close
        const btnCloseMaster = document.getElementById('btnCloseMaster');
        if (btnCloseMaster) {
            btnCloseMaster.addEventListener('click', closeMasterModal);
        }

        const btnBatalMaster = document.getElementById('btnBatalMaster');
        if (btnBatalMaster) {
            btnBatalMaster.addEventListener('click', closeMasterModal);
        }

        const formMaster = document.getElementById('formMaster');
        if (formMaster) {
            formMaster.addEventListener('submit', handleSimpanMaster);
        }
    }

    // === SIDEBAR FUNCTIONS ===
    function toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');
        if (sidebar) {
            sidebar.classList.toggle('open');
            if (overlay) {
                overlay.classList.toggle('show', sidebar.classList.contains('open'));
            }
        }
    }

    function closeSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');
        if (sidebar) sidebar.classList.remove('open');
        if (overlay) overlay.classList.remove('show');
    }

    function switchSection(section) {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        const activeNav = document.querySelector(`[data-section="${section}"]`);
        if (activeNav) activeNav.classList.add('active');

        document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));

        if (section === 'dashboard') {
            document.getElementById('sectionDashboard').classList.add('active');
        } else if (section === 'listKeluhan') {
            document.getElementById('sectionDashboard').classList.add('active');
            setTimeout(() => {
                const listSection = document.getElementById('listKeluhanSection');
                if (listSection) listSection.scrollIntoView({ behavior: 'smooth' });
            }, 100);
        } else if (section === 'masterData') {
            document.getElementById('sectionMasterData').classList.add('active');
            loadMasterData();
        } else if (section === 'laporan') { // ← TAMBAHKAN CASE INI
            document.getElementById('sectionLaporan').classList.add('active');
            initLaporan();
        }

        closeSidebar();
    }

    function loadDashboardData() {
        fetch(CONFIG.GAS_URL + '?action=getDashboardData')
            .then(r => r.json())
            .then(result => {
                if (result.success) {
                    renderDashboard(result.data);
                }
            })
            .catch(() => {
                renderDashboard({
                    total: 48, proses: 14, selesai: 31, tidak: 3,
                    keluhan: getFallbackKeluhan()
                });
            });
    }

    function renderDashboard(data) {
        const statTotal = document.getElementById('statTotal');
        const statProses = document.getElementById('statProses');
        const statSelesai = document.getElementById('statSelesai');
        const statTidak = document.getElementById('statTidak');
        const navBadge = document.getElementById('navBadge');

        if (statTotal) statTotal.textContent = data.total || 0;
        if (statProses) statProses.textContent = data.proses || 0;
        if (statSelesai) statSelesai.textContent = data.selesai || 0;
        if (statTidak) statTidak.textContent = data.tidak || 0;
        if (navBadge) navBadge.textContent = data.proses || 0;

        state.keluhanList = data.keluhan || [];
        state.filteredList = [...state.keluhanList];
        renderTableKeluhan();
    }

        function renderTableKeluhan() {
            const tbody = document.getElementById('tableKeluhanBody');
            if (!tbody) return;
            tbody.innerHTML = '';

            const totalItems = state.filteredList.length;
            const totalPages = Math.max(1, Math.ceil(totalItems / state.itemsPerPage));

            // Pastikan currentPage valid
            if (state.currentPage > totalPages) {
                state.currentPage = totalPages;
            }
            if (state.currentPage < 1) {
                state.currentPage = 1;
            }

            // Hitung slice untuk halaman aktif
            const startIndex = (state.currentPage - 1) * state.itemsPerPage;
            const endIndex = Math.min(startIndex + state.itemsPerPage, totalItems);
            const pageItems = state.filteredList.slice(startIndex, endIndex);

            // Render baris tabel
            if (pageItems.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--color-text-muted);">Tidak ada data keluhan</td></tr>';
            } else {
                pageItems.forEach(k => {
                    const tr = document.createElement('tr');
                    const statusClass = k.status === 'Selesai' ? 'status-selesai' : k.status === 'Dalam Proses' ? 'status-proses' : 'status-tidak';
                    const statusIcon = k.status === 'Selesai' ? 'check-circle-2' : k.status === 'Dalam Proses' ? 'loader' : 'ban';
                    const actionIcon = (k.status === 'Selesai' || k.status === 'Tidak Dapat Ditindaklanjuti') ? 'eye' : 'wrench';

                    tr.innerHTML = `
                        <td><span class="ticket-link" data-tiket="${escapeHtml(k.idTiket)}">${escapeHtml(k.idTiket)}</span></td>
                        <td>
                            <div class="ruangan-name">${escapeHtml(k.ruangan)}</div>
                            <div class="tanggal-text">${escapeHtml(formatTanggal(k.tanggalKeluhan))}</div>
                        </td>
                        <td>
                            <div class="jenis-text">${escapeHtml(k.jenisKeluhan)}${k.subJenisKeluhan ? ' • ' + escapeHtml(k.subJenisKeluhan) : ''}</div>
                            <div class="deskripsi-text">${escapeHtml(truncate(k.deskripsi, 60))}</div>
                        </td>
                        <td><span class="waktu-respons">${escapeHtml(k.waktuRespons || '-')}</span></td>
                        <td><span class="status-badge-table ${statusClass}"><i data-lucide="${statusIcon}"></i>${escapeHtml(k.status)}</span></td>
                        <td>
                            <div class="action-buttons">
                                <button class="btn-action btn-tindak ${k.status === 'Selesai' ? 'view' : ''}" data-tiket="${escapeHtml(k.idTiket)}" type="button">
                                    <i data-lucide="${actionIcon}"></i> Tindak Lanjut
                                </button>
                                <button class="btn-action btn-hapus" data-tiket="${escapeHtml(k.idTiket)}" title="Hapus" type="button">
                                    <i data-lucide="trash-2"></i>
                                </button>
                            </div>
                        </td>
                    `;
                    tbody.appendChild(tr);
                });
            }

            lucide.createIcons();

            // Bind event tombol di tabel
            tbody.querySelectorAll('.ticket-link, .btn-tindak').forEach(btn => {
                btn.addEventListener('click', function() {
                    openTindakLanjutModal(this.getAttribute('data-tiket'));
                });
            });

            tbody.querySelectorAll('.btn-hapus').forEach(btn => {
                btn.addEventListener('click', function() {
                    const tiket = this.getAttribute('data-tiket');
                    if (confirm('Yakin ingin menghapus keluhan ' + tiket + '?')) {
                        hapusKeluhan(tiket);
                    }
                });
            });

            // Render pagination
            renderPagination(totalItems, totalPages);
        }

    function applyFilterAndSearch() {
        resetPagination();
        state.filteredList = state.keluhanList.filter(k => {
            const matchFilter = state.currentFilter === 'semua' || k.status === state.currentFilter;
            const s = state.currentSearch;
            const matchSearch = !s || k.idTiket.toLowerCase().includes(s) || k.ruangan.toLowerCase().includes(s) || k.deskripsi.toLowerCase().includes(s);
            return matchFilter && matchSearch;
        });
        renderTableKeluhan();
    }

    function openTindakLanjutModal(tiket) {
        const k = state.keluhanList.find(x => x.idTiket === tiket);
        if (!k) return;

        state.selectedTiket = k;

        const modalTicketInfo = document.getElementById('modalTicketInfo');
        const detailTanggal = document.getElementById('detailTanggal');
        const detailRuangan = document.getElementById('detailRuangan');
        const detailJenis = document.getElementById('detailJenis');
        const detailDeskripsi = document.getElementById('detailDeskripsi');
        const detailFotoContainer = document.getElementById('detailFotoContainer');
        const detailFotoLink = document.getElementById('detailFotoLink');
        const detailFotoName = document.getElementById('detailFotoName');
        const tanggalTindakLanjut = document.getElementById('tanggalTindakLanjut');
        const tindakanIt = document.getElementById('tindakanIt');

        if (modalTicketInfo) modalTicketInfo.textContent = `${k.idTiket} • ${k.ruangan}`;
        if (detailTanggal) detailTanggal.textContent = formatTanggal(k.tanggalKeluhan);
        if (detailRuangan) detailRuangan.textContent = k.ruangan;
        if (detailJenis) detailJenis.textContent = `${k.jenisKeluhan}${k.subJenisKeluhan ? ' • ' + k.subJenisKeluhan : ''}`;
        if (detailDeskripsi) detailDeskripsi.textContent = k.deskripsi;

        if (k.urlFotoKeluhan) {
            if (detailFotoContainer) detailFotoContainer.style.display = 'block';
            if (detailFotoLink) detailFotoLink.href = k.urlFotoKeluhan;
            if (detailFotoName) detailFotoName.textContent = 'foto_keluhan.jpg';
        } else {
            if (detailFotoContainer) detailFotoContainer.style.display = 'none';
        }

        const now = new Date();
        const offset = now.getTimezoneOffset() * 60000;
        if (tanggalTindakLanjut) {
            tanggalTindakLanjut.value = new Date(now - offset).toISOString().slice(0, 16);
        }
        if (tindakanIt) tindakanIt.value = k.tindakanIt || '';

        const statusValue = k.status || 'Dalam Proses';
        document.querySelectorAll('.status-radio').forEach(r => {
            r.classList.remove('selected');
            if (r.getAttribute('data-status') === statusValue) {
                r.classList.add('selected');
                const input = r.querySelector('input');
                if (input) input.checked = true;
            }
        });

        const modal = document.getElementById('modalTindakLanjut');
        if (modal) modal.style.display = 'flex';
    }

    function closeTindakLanjutModal() {
        const modal = document.getElementById('modalTindakLanjut');
        if (modal) modal.style.display = 'none';
        state.selectedTiket = null;
    }

    function handleSimpanTindakLanjut(e) {
        e.preventDefault();
        if (state.isSubmitting) return;

        const statusSelected = document.querySelector('.status-radio.selected');
        if (!statusSelected) {
            showToast('error', 'Validasi', 'Pilih status penanganan');
            return;
        }

        state.isSubmitting = true;
        const btn = document.getElementById('btnSimpanTl');
        if (btn) {
            btn.disabled = true;
            btn.classList.add('btn-loading');
        }

        const fotoInput = document.getElementById('fotoTindakLanjut');
        const fotoFile = fotoInput ? fotoInput.files[0] : null;

        const simpanData = () => {
            const payload = {
                action: 'simpanTindakLanjut',
                idTiket: state.selectedTiket.idTiket,
                tanggalTindakLanjut: document.getElementById('tanggalTindakLanjut').value,
                tindakanIt: document.getElementById('tindakanIt').value.trim(),
                status: statusSelected.getAttribute('data-status')
            };

            fetch(CONFIG.GAS_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify(payload)
            })
            .then(r => r.json())
            .then(result => {
                state.isSubmitting = false;
                if (btn) {
                    btn.disabled = false;
                    btn.classList.remove('btn-loading');
                }
                if (result.success) {
                    showToast('success', 'Berhasil', 'Tindak lanjut berhasil disimpan');
                    closeTindakLanjutModal();
                    loadDashboardData();
                } else {
                    showToast('error', 'Gagal', result.message || 'Terjadi kesalahan');
                }
            })
            .catch(() => {
                state.isSubmitting = false;
                if (btn) {
                    btn.disabled = false;
                    btn.classList.remove('btn-loading');
                }
                showToast('error', 'Koneksi Gagal', 'Tidak dapat terhubung ke server');
            });
        };

        if (fotoFile) {
            if (fotoFile.size > 2 * 1024 * 1024) {
                showToast('error', 'Ukuran File', 'Maksimal 2 MB');
                state.isSubmitting = false;
                if (btn) {
                    btn.disabled = false;
                    btn.classList.remove('btn-loading');
                }
                return;
            }
            const reader = new FileReader();
            reader.onload = function(ev) {
                fetch(CONFIG.GAS_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({
                        action: 'uploadFotoTindakLanjut',
                        idTiket: state.selectedTiket.idTiket,
                        fotoBase64: ev.target.result,
                        fotoName: fotoFile.name
                    })
                })
                .then(r => r.json())
                .then(result => {
                    if (result.success) simpanData();
                    else {
                        showToast('error', 'Upload Gagal', result.message);
                        state.isSubmitting = false;
                        if (btn) {
                            btn.disabled = false;
                            btn.classList.remove('btn-loading');
                        }
                    }
                });
            };
            reader.readAsDataURL(fotoFile);
        } else {
            simpanData();
        }
    }

    function hapusKeluhan(tiket) {
        fetch(CONFIG.GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'hapusKeluhan', idTiket: tiket })
        })
        .then(r => r.json())
        .then(result => {
            if (result.success) {
                showToast('success', 'Dihapus', 'Keluhan ' + tiket + ' berhasil dihapus');
                loadDashboardData();
            } else {
                showToast('error', 'Gagal', result.message);
            }
        });
    }

    function loadMasterData() {
        fetch(CONFIG.GAS_URL + '?action=getMasterData')
            .then(r => r.json())
            .then(result => {
                if (result.success) {
                    state.masterData = result.data;
                    renderMasterData();
                }
            })
            .catch(() => {
                state.masterData = {
                    admin: [
                        { id: 1, nama: 'Budi Santoso', username: 'budi.it', aktif: true },
                        { id: 2, nama: 'Rina Oktaviani', username: 'rina.simrs', aktif: true }
                    ],
                    ruangan: [
                        { id: 1, nama: 'IGD (Instalasi Gawat Darurat)', aktif: true },
                        { id: 2, nama: 'ICU (Intensive Care Unit)', aktif: true },
                        { id: 3, nama: 'IBS (Instalasi Bedah Sentral)', aktif: true },
                        { id: 4, nama: 'Farmasi & Laboratorium', aktif: true }
                    ],
                    jenis: [
                        { id: 1, kategori: 'Hardware (Perangkat Keras)', sub: 'Komputer, Printer, Speaker, Layar', aktif: true },
                        { id: 2, kategori: 'Software (Perangkat Lunak)', sub: 'OS, Aplikasi, Driver, Reset', aktif: true },
                        { id: 3, kategori: 'Network & Connection', sub: 'LAN, Wi-Fi, Switch, Router', aktif: true },
                        { id: 4, kategori: 'Akun, Hak Akses & SIMRS', sub: 'Reset Password, Modul SIMRS', aktif: true }
                    ]
                };
                renderMasterData();
            });
    }

    function renderMasterData() {
        const listAdmin = document.getElementById('listAdmin');
        if (listAdmin) {
            listAdmin.innerHTML = state.masterData.admin.length === 0
                ? '<p style="text-align:center;color:var(--color-text-muted);padding:20px;">Belum ada data admin</p>'
                : state.masterData.admin.map(a => `
                    <div class="master-item">
                        <div class="master-item-info">
                            <div class="master-item-name">${escapeHtml(a.nama)}</div>
                            <div class="master-item-sub">${escapeHtml(a.username)} • ${a.aktif ? 'Aktif' : 'Nonaktif'}</div>
                        </div>
                        <div class="master-item-actions">
                            <button class="btn-icon btn-edit-item" data-type="admin" data-id="${a.id}" title="Edit" type="button"><i data-lucide="pencil"></i></button>
                            <button class="btn-icon btn-delete-item" data-type="admin" data-id="${a.id}" title="Hapus" type="button"><i data-lucide="trash-2"></i></button>
                            <span class="badge-aktif">${a.aktif ? 'Aktif' : 'Nonaktif'}</span>
                        </div>
                    </div>`).join('');
        }

        const listRuangan = document.getElementById('listRuangan');
        if (listRuangan) {
            listRuangan.innerHTML = state.masterData.ruangan.length === 0
                ? '<p style="text-align:center;color:var(--color-text-muted);padding:20px;">Belum ada data ruangan</p>'
                : state.masterData.ruangan.map(r => `
                    <div class="master-item">
                        <div class="master-item-info"><div class="master-item-name">${escapeHtml(r.nama)}</div></div>
                        <div class="master-item-actions">
                            <button class="btn-icon btn-edit-item" data-type="ruangan" data-id="${r.id}" title="Edit" type="button"><i data-lucide="pencil"></i></button>
                            <button class="btn-icon btn-delete-item" data-type="ruangan" data-id="${r.id}" title="Hapus" type="button"><i data-lucide="trash-2"></i></button>
                        </div>
                    </div>`).join('');
        }

        const listJenis = document.getElementById('listJenis');
        if (listJenis) {
            listJenis.innerHTML = state.masterData.jenis.length === 0
                ? '<p style="text-align:center;color:var(--color-text-muted);padding:20px;">Belum ada data jenis</p>'
                : state.masterData.jenis.map(j => `
                    <div class="master-item">
                        <div class="master-item-info">
                            <div class="master-item-name">${escapeHtml(j.kategori)}</div>
                            <div class="master-item-sub">${escapeHtml(j.sub || '')}</div>
                        </div>
                        <div class="master-item-actions">
                            <button class="btn-icon btn-edit-item" data-type="jenis" data-id="${j.id}" title="Edit" type="button"><i data-lucide="pencil"></i></button>
                            <button class="btn-icon btn-delete-item" data-type="jenis" data-id="${j.id}" title="Hapus" type="button"><i data-lucide="trash-2"></i></button>
                        </div>
                    </div>`).join('');
        }

        lucide.createIcons();
        bindMasterItemEvents();
    }

    function bindMasterItemEvents() {
        document.querySelectorAll('.btn-edit-item').forEach(btn => {
            btn.addEventListener('click', function() {
                openEditMasterModal(this.getAttribute('data-type'), parseInt(this.getAttribute('data-id')));
            });
        });
        document.querySelectorAll('.btn-delete-item').forEach(btn => {
            btn.addEventListener('click', function() {
                const type = this.getAttribute('data-type');
                const id = parseInt(this.getAttribute('data-id'));
                const item = state.masterData[type].find(x => x.id === id);
                const nama = item ? (item.nama || item.kategori) : '';
                if (confirm('Yakin ingin menghapus "' + nama + '"?')) {
                    hapusMasterData(type, id);
                }
            });
        });
    }

    function openEditMasterModal(type, id) {
        const item = state.masterData[type].find(x => x.id === id);
        if (item) openMasterModal(type, item);
    }

    function openMasterModal(type, editData = null) {
        state.masterType = type;
        const isEdit = editData !== null;
        const titles = {
            admin: isEdit ? 'Edit Akun Admin' : 'Tambah Akun Admin',
            ruangan: isEdit ? 'Edit Ruangan' : 'Tambah Ruangan',
            jenis: isEdit ? 'Edit Jenis Keluhan' : 'Tambah Jenis Keluhan'
        };
        const masterModalTitle = document.getElementById('masterModalTitle');
        if (masterModalTitle) masterModalTitle.textContent = titles[type];

        const fields = document.getElementById('masterFormFields');
        if (!fields) return;

        if (type === 'admin') {
            fields.innerHTML = `
                <div class="form-group"><label class="form-label">Nama Admin</label><input type="text" name="nama" class="form-input" value="${isEdit ? escapeHtml(editData.nama) : ''}" required></div>
                <div class="form-group"><label class="form-label">Username</label><input type="text" name="username" class="form-input" value="${isEdit ? escapeHtml(editData.username) : ''}" required></div>
                <div class="form-group"><label class="form-label">Password ${isEdit ? '(kosongkan jika tidak diubah)' : ''}</label><input type="password" name="password" class="form-input" ${isEdit ? '' : 'required'}></div>`;
        } else if (type === 'ruangan') {
            fields.innerHTML = `<div class="form-group"><label class="form-label">Nama Ruangan</label><input type="text" name="nama" class="form-input" value="${isEdit ? escapeHtml(editData.nama) : ''}" required></div>`;
        } else if (type === 'jenis') {
            fields.innerHTML = `
                <div class="form-group"><label class="form-label">Kategori Utama</label><input type="text" name="kategori" class="form-input" value="${isEdit ? escapeHtml(editData.kategori) : ''}" required></div>
                <div class="form-group"><label class="form-label">Sub Kategori (pisahkan dengan koma)</label><input type="text" name="sub" class="form-input" placeholder="Sub1, Sub2, Sub3" value="${isEdit ? escapeHtml(editData.sub || '') : ''}"></div>`;
        }

        if (isEdit) {
            fields.setAttribute('data-edit-id', editData.id);
            fields.setAttribute('data-edit-mode', 'true');
        } else {
            fields.removeAttribute('data-edit-id');
            fields.removeAttribute('data-edit-mode');
        }

        const modal = document.getElementById('modalMaster');
        if (modal) modal.style.display = 'flex';
    }

    function closeMasterModal() {
        const modal = document.getElementById('modalMaster');
        if (modal) modal.style.display = 'none';
        const formMaster = document.getElementById('formMaster');
        if (formMaster) formMaster.reset();
        state.masterType = null;
    }

    function handleSimpanMaster(e) {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);
        const fields = document.getElementById('masterFormFields');
        const isEdit = fields.getAttribute('data-edit-mode') === 'true';
        const editId = isEdit ? parseInt(fields.getAttribute('data-edit-id')) : null;

        fetch(CONFIG.GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'simpanMasterData',
                type: state.masterType,
                data: data,
                isEdit: isEdit,
                editId: editId
            })
        })
        .then(r => r.json())
        .then(result => {
            if (result.success) {
                showToast('success', 'Berhasil', isEdit ? 'Data diperbarui' : 'Data ditambahkan');
                closeMasterModal();
                loadMasterData();
            } else {
                showToast('error', 'Gagal', result.message || 'Terjadi kesalahan');
            }
        })
        .catch(() => showToast('error', 'Koneksi Gagal', 'Tidak dapat terhubung ke server'));
    }

    function hapusMasterData(type, id) {
        fetch(CONFIG.GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'hapusMasterData', type: type, id: id })
        })
        .then(r => r.json())
        .then(result => {
            if (result.success) {
                showToast('success', 'Dihapus', 'Data master dihapus');
                loadMasterData();
            } else {
                showToast('error', 'Gagal', result.message || 'Tidak dapat menghapus');
            }
        })
        .catch(() => showToast('error', 'Koneksi Gagal', 'Tidak dapat terhubung'));
    }

    function handleLogout() {
        sessionStorage.removeItem('adminSession');
        showToast('success', 'Logout Berhasil', 'Anda telah keluar dari sistem');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 800);
    }

    function showToast(type, title, message) {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = 'toast toast-' + type;
        const icons = { success: 'check-circle-2', error: 'x-circle', warning: 'alert-triangle', info: 'info' };
        toast.innerHTML = `
            <div class="toast-icon"><i data-lucide="${icons[type]}"></i></div>
            <div class="toast-content"><p class="toast-title">${escapeHtml(title)}</p><p class="toast-message">${escapeHtml(message)}</p></div>
            <button class="toast-close" type="button"><i data-lucide="x"></i></button>`;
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

    function truncate(text, len) {
        if (!text) return '';
        return text.length > len ? text.substring(0, len) + '...' : text;
    }

    function formatTanggal(tanggal) {
        if (!tanggal) return '-';
        try {
            const d = new Date(tanggal);
            const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
            return `${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        } catch (e) {
            return tanggal;
        }
    }

    function getFallbackKeluhan() {
        return [
            { idTiket: 'IT-20261226-001', tanggalKeluhan: '2026-12-26T09:45', ruangan: 'IGD', jenisKeluhan: 'Hardware', subJenisKeluhan: 'Printer', deskripsi: 'Printer label pasien macet saat cetak gelang', waktuRespons: '12 mnt', status: 'Dalam Proses' },
            { idTiket: 'IT-20261226-002', tanggalKeluhan: '2026-12-26T08:30', ruangan: 'ICU', jenisKeluhan: 'Aplikasi SIMRS', subJenisKeluhan: '', deskripsi: 'Session SIMRS timeout saat simpan resume medis', waktuRespons: '18 mnt', status: 'Selesai' },
            { idTiket: 'IT-20261225-019', tanggalKeluhan: '2026-12-25T15:10', ruangan: 'IBS', jenisKeluhan: 'Hardware', subJenisKeluhan: 'Layar', deskripsi: 'Panel LCD monitor pecah akibat benturan troli', waktuRespons: '25 mnt', status: 'Tidak Dapat Ditindaklanjuti' }
        ];
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAdminApp);
    } else {
        initAdminApp();
    }

// ============================================
// PAGINATION
// ============================================
function renderPagination(totalItems, totalPages) {
    const container = document.getElementById('paginationContainer');
    const info = document.getElementById('paginationInfo');
    const controls = document.getElementById('paginationControls');
    const perPageSelect = document.getElementById('perPageSelect');

    if (!container) return;

    // Sembunyikan pagination jika data <= itemsPerPage
    if (totalItems <= state.itemsPerPage) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'flex';

    // Update info teks
    const startIndex = (state.currentPage - 1) * state.itemsPerPage + 1;
    const endIndex = Math.min(state.currentPage * state.itemsPerPage, totalItems);
    if (info) {
        info.textContent = `Menampilkan ${startIndex}-${endIndex} dari ${totalItems} keluhan`;
    }

    // Set value select per-page
    if (perPageSelect) {
        perPageSelect.value = state.itemsPerPage;
    }

    // Render tombol pagination
    if (!controls) return;
    controls.innerHTML = '';

    // Tombol Previous
    const btnPrev = document.createElement('button');
    btnPrev.className = 'pagination-btn' + (state.currentPage === 1 ? ' disabled' : '');
    btnPrev.innerHTML = '<i data-lucide="chevron-left"></i>';
    btnPrev.disabled = state.currentPage === 1;
    btnPrev.addEventListener('click', () => goToPage(state.currentPage - 1));
    controls.appendChild(btnPrev);

    // Nomor halaman dengan ellipsis
    const pages = generatePageNumbers(state.currentPage, totalPages);
    pages.forEach(p => {
        if (p === '...') {
            const span = document.createElement('span');
            span.className = 'pagination-ellipsis';
            span.textContent = '...';
            controls.appendChild(span);
        } else {
            const btn = document.createElement('button');
            btn.className = 'pagination-btn' + (p === state.currentPage ? ' active' : '');
            btn.textContent = p;
            btn.addEventListener('click', () => goToPage(p));
            controls.appendChild(btn);
        }
    });

    // Tombol Next
    const btnNext = document.createElement('button');
    btnNext.className = 'pagination-btn' + (state.currentPage === totalPages ? ' disabled' : '');
    btnNext.innerHTML = '<i data-lucide="chevron-right"></i>';
    btnNext.disabled = state.currentPage === totalPages;
    btnNext.addEventListener('click', () => goToPage(state.currentPage + 1));
    controls.appendChild(btnNext);

    lucide.createIcons();
}

function generatePageNumbers(current, total) {
    if (total <= 7) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }

    const pages = [];
    pages.push(1);

    if (current > 3) {
        pages.push('...');
    }

    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    for (let i = start; i <= end; i++) {
        pages.push(i);
    }

    if (current < total - 2) {
        pages.push('...');
    }

    pages.push(total);
    return pages;
}

function goToPage(page) {
    const totalPages = Math.ceil(state.filteredList.length / state.itemsPerPage);
    if (page < 1 || page > totalPages) return;

    state.currentPage = page;
    renderTableKeluhan();

    // Scroll ke atas tabel
    const listSection = document.getElementById('listKeluhanSection');
    if (listSection) {
        listSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function resetPagination() {
    state.currentPage = 1;
}

// ============================================
// LAPORAN & EXPORT PDF
// ============================================

function initLaporan() {
    populateFilterRuangan();
    setDefaultTanggalFilter();
    
    // PERBAIKAN: Ganti renderLaporan() menjadi filterDanRenderLaporan()
    filterDanRenderLaporan(); 
    
    bindLaporanEvents();
}

function populateFilterRuangan() {
    const select = document.getElementById('filterRuanganLaporan');
    if (!select) return;
    
    select.innerHTML = '<option value="semua">Semua Ruangan</option>';
    
    if (state.masterData.ruangan && state.masterData.ruangan.length > 0) {
        state.masterData.ruangan.forEach(r => {
            const opt = document.createElement('option');
            opt.value = r.nama;
            opt.textContent = r.nama;
            select.appendChild(opt);
        });
    } else {
        // Fallback ruangan umum
        const ruanganDefault = ['IGD', 'ICU', 'IBS', 'Rawat Inap', 'Poliklinik', 'Laboratorium', 'Radiologi', 'Farmasi'];
        ruanganDefault.forEach(r => {
            const opt = document.createElement('option');
            opt.value = r;
            opt.textContent = r;
            select.appendChild(opt);
        });
    }
}

function setDefaultTanggalFilter() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    
    const formatDate = (d) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };
    
    const inputMulai = document.getElementById('filterTanggalMulai');
    const inputAkhir = document.getElementById('filterTanggalAkhir');
    
    if (inputMulai) inputMulai.value = formatDate(firstDay);
    if (inputAkhir) inputAkhir.value = formatDate(today);
}

function bindLaporanEvents() {
    const btnTerapkan = document.getElementById('btnTerapkanFilterLaporan') || document.getElementById('btnTerapkanFilter');
    const btnReset = document.getElementById('btnResetFilterLaporan');
    const btnExport = document.getElementById('btnExportPDF');
    
    if (btnTerapkan) {
        btnTerapkan.addEventListener('click', function() {
            terapkanFilterLaporan();
        });
    }
    
    if (btnReset) {
        btnReset.addEventListener('click', function() {
            resetFilterLaporan();
        });
    }
    
    if (btnExport) {
        btnExport.addEventListener('click', function() {
            exportPDF();
        });
    }
}

function terapkanFilterLaporan() {
    const tanggalMulai = document.getElementById('filterTanggalMulai').value;
    const tanggalAkhir = document.getElementById('filterTanggalAkhir').value;
    const status = document.getElementById('filterStatusLaporan').value;
    const ruangan = document.getElementById('filterRuanganLaporan').value;
    
    state.laporanFilter = { tanggalMulai, tanggalAkhir, status, ruangan };
    
    filterDanRenderLaporan();
    showToast('success', 'Filter Diterapkan', 'Laporan telah difilter sesuai kriteria');
}

function resetFilterLaporan() {
    setDefaultTanggalFilter();
    document.getElementById('filterStatusLaporan').value = 'semua';
    document.getElementById('filterRuanganLaporan').value = 'semua';
    
    state.laporanFilter = {
        tanggalMulai: document.getElementById('filterTanggalMulai').value,
        tanggalAkhir: document.getElementById('filterTanggalAkhir').value,
        status: 'semua',
        ruangan: 'semua'
    };
    
    filterDanRenderLaporan();
    showToast('info', 'Filter Direset', 'Menampilkan semua keluhan');
}

function filterDanRenderLaporan() {
    const { tanggalMulai, tanggalAkhir, status, ruangan } = state.laporanFilter;
    
    state.laporanFiltered = state.keluhanList.filter(k => {
        // Filter tanggal
        if (tanggalMulai) {
            const tglKeluhan = new Date(k.tanggalKeluhan);
            const tglMulai = new Date(tanggalMulai);
            tglMulai.setHours(0, 0, 0, 0);
            if (tglKeluhan < tglMulai) return false;
        }
        
        if (tanggalAkhir) {
            const tglKeluhan = new Date(k.tanggalKeluhan);
            const tglAkhir = new Date(tanggalAkhir);
            tglAkhir.setHours(23, 59, 59, 999);
            if (tglKeluhan > tglAkhir) return false;
        }
        
        // Filter status
        if (status !== 'semua' && k.status !== status) return false;
        
        // Filter ruangan
        if (ruangan !== 'semua' && k.ruangan !== ruangan) return false;
        
        return true;
    });
    
    // Sort by tanggal terbaru
    state.laporanFiltered.sort((a, b) => new Date(b.tanggalKeluhan) - new Date(a.tanggalKeluhan));
    
    updateStatistikLaporan();
    renderTabelLaporan();
}

function updateStatistikLaporan() {
    const data = state.laporanFiltered;
    const total = data.length;
    const selesai = data.filter(k => k.status === 'Selesai').length;
    const proses = data.filter(k => k.status === 'Dalam Proses').length;
    const tidak = data.filter(k => k.status === 'Tidak Dapat Ditindaklanjuti').length;
    
    const elTotal = document.getElementById('lapStatTotal');
    const elSelesai = document.getElementById('lapStatSelesai');
    const elProses = document.getElementById('lapStatProses');
    const elTidak = document.getElementById('lapStatTidak');
    
    if (elTotal) elTotal.textContent = total;
    if (elSelesai) elSelesai.textContent = selesai;
    if (elProses) elProses.textContent = proses;
    if (elTidak) elTidak.textContent = tidak;
}

function renderTabelLaporan() {
    const tbody = document.getElementById('tabelLaporanBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    const infoText = document.getElementById('laporanInfoText');
    
    if (state.laporanFiltered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--color-text-muted);">Tidak ada data keluhan sesuai filter</td></tr>';
        if (infoText) infoText.textContent = 'Tidak ada data untuk ditampilkan';
        return;
    }
    
    // Update info text
    const { tanggalMulai, tanggalAkhir, status, ruangan } = state.laporanFilter;
    let infoParts = [];
    if (tanggalMulai && tanggalAkhir) {
        infoParts.push(`${formatTanggalShort(tanggalMulai)} - ${formatTanggalShort(tanggalAkhir)}`);
    }
    if (status !== 'semua') infoParts.push(`Status: ${status}`);
    if (ruangan !== 'semua') infoParts.push(`Ruangan: ${ruangan}`);
    
    if (infoText) {
        infoText.textContent = infoParts.length > 0 
            ? `Menampilkan ${state.laporanFiltered.length} keluhan (${infoParts.join(' • ')})`
            : `Menampilkan semua ${state.laporanFiltered.length} keluhan`;
    }
    
    // Render rows
    state.laporanFiltered.forEach((k, index) => {
        const tr = document.createElement('tr');
        const statusClass = k.status === 'Selesai' ? 'status-selesai' : k.status === 'Dalam Proses' ? 'status-proses' : 'status-tidak';
        const statusIcon = k.status === 'Selesai' ? 'check-circle-2' : k.status === 'Dalam Proses' ? 'loader' : 'ban';
        
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td><span class="ticket-link">${escapeHtml(k.idTiket)}</span></td>
            <td>${escapeHtml(formatTanggalShort(k.tanggalKeluhan))}</td>
            <td>${escapeHtml(k.ruangan)}</td>
            <td>${escapeHtml(k.jenisKeluhan)}${k.subJenisKeluhan ? '<br><small>' + escapeHtml(k.subJenisKeluhan) + '</small>' : ''}</td>
            <td style="max-width:250px;"><small>${escapeHtml(truncate(k.deskripsi, 80))}</small></td>
            <td><span class="status-badge-table ${statusClass}"><i data-lucide="${statusIcon}"></i>${escapeHtml(k.status)}</span></td>
            <td>${escapeHtml(k.waktuRespons || '-')}</td>
        `;
        tbody.appendChild(tr);
    });
    
    lucide.createIcons();
}

function formatTanggalShort(tanggal) {
    if (!tanggal) return '-';
    try {
        const d = new Date(tanggal);
        const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        return `${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
    } catch (e) {
        return tanggal;
    }
}

function exportPDF() {
    if (state.laporanFiltered.length === 0) {
        showToast('warning', 'Tidak Ada Data', 'Tidak ada data untuk di-export. Ubah filter terlebih dahulu.');
        return;
    }
    
    const btnExport = document.getElementById('btnExportPDF');
    if (btnExport) {
        btnExport.disabled = true;
        btnExport.classList.add('btn-loading');
    }
    
    showToast('info', 'Membuat PDF', 'Sedang memproses laporan...');
    
    // Tampilkan header & footer PDF
    const pdfHeader = document.getElementById('laporanPdfHeader');
    const pdfFooter = document.getElementById('laporanPdfFooter');
    if (pdfHeader) pdfHeader.style.display = 'block';
    if (pdfFooter) pdfFooter.style.display = 'block';
    
    // Isi meta PDF
    const { tanggalMulai, tanggalAkhir, status, ruangan } = state.laporanFilter;
    const periodeText = (tanggalMulai && tanggalAkhir) 
        ? `${formatTanggalShort(tanggalMulai)} - ${formatTanggalShort(tanggalAkhir)}`
        : 'Semua Periode';
    
    const elPeriode = document.getElementById('pdfPeriode');
    const elTanggalCetak = document.getElementById('pdfTanggalCetak');
    const elAdmin = document.getElementById('pdfAdmin');
    const elTtdTanggal = document.getElementById('pdfTtdTanggal');
    const elTtdNama = document.getElementById('pdfTtdNama');
    
    if (elPeriode) elPeriode.textContent = periodeText;
    if (elTanggalCetak) elTanggalCetak.textContent = formatTanggalLengkap(new Date());
    if (elAdmin) {
        const session = sessionStorage.getItem('adminSession');
        const admin = session ? JSON.parse(session) : null;
        elAdmin.textContent = admin ? admin.namaAdmin : 'Admin IT';
    }
    if (elTtdTanggal) elTtdTanggal.textContent = formatTanggalLengkap(new Date());
    if (elTtdNama) {
        const session = sessionStorage.getItem('adminSession');
        const admin = session ? JSON.parse(session) : null;
        elTtdNama.textContent = admin ? admin.namaAdmin : 'Admin IT';
    }
    
    // Element yang akan di-convert ke PDF
    const element = document.getElementById('laporanContent');
    
    const opt = {
        margin: [10, 10, 10, 10],
        filename: `Laporan_IT_${tanggalMulai || 'all'}_sampai_${tanggalAkhir || 'all'}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { 
            scale: 2,
            useCORS: true,
            letterRendering: true,
            scrollY: 0
        },
        jsPDF: { 
            unit: 'mm', 
            format: 'a4', 
            orientation: 'landscape'
        },
        pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    };
    
    html2pdf().set(opt).from(element).save().then(() => {
        // Sembunyikan lagi header/footer PDF
        if (pdfHeader) pdfHeader.style.display = 'none';
        if (pdfFooter) pdfFooter.style.display = 'none';
        
        if (btnExport) {
            btnExport.disabled = false;
            btnExport.classList.remove('btn-loading');
        }
        
        showToast('success', 'PDF Berhasil', 'Laporan berhasil di-download');
    }).catch(err => {
        console.error('PDF Error:', err);
        if (pdfHeader) pdfHeader.style.display = 'none';
        if (pdfFooter) pdfFooter.style.display = 'none';
        if (btnExport) {
            btnExport.disabled = false;
            btnExport.classList.remove('btn-loading');
        }
        showToast('error', 'Gagal Export PDF', err.message || 'Terjadi kesalahan saat membuat PDF');
    });
}

function formatTanggalLengkap(date) {
    const tanggal = date.getDate();
    const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const tahun = date.getFullYear();
    const jam = String(date.getHours()).padStart(2, '0');
    const menit = String(date.getMinutes()).padStart(2, '0');
    return `${tanggal} ${bulan[date.getMonth()]} ${tahun}, ${jam}:${menit}`;
}


})();