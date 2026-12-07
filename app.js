// =========================================================================
// 1. KONFIGURASI SUPABASE OTOMATIS
// =========================================================================
const SUPABASE_PROJECT_URL = 'https://dgiklkxvktunuawtvyys.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_cv_hzs_2_0Fag7ksAs9akQ_rgP-VxGW';

// =========================================================================
// 2. HELPER KONVERSI ANGKA ARAB, TERBILANG ARAB (TAFQIT) & PREDIKAT
// =========================================================================
function toArabicDigits(input) {
    if (input === null || input === undefined || input === '') return '';
    const arabicNumbers = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return String(input).replace(/[0-9]/g, d => arabicNumbers[parseInt(d, 10)]).replace(/\./g, '٫');
}

function numberToArabicWords(num) {
    if (num === null || num === undefined || isNaN(num) || num === '') return '-';
    num = parseFloat(num);
    if (num === 0) return 'صفر';

    if (!Number.isInteger(num)) {
        const parts = num.toFixed(1).split('.');
        const intPart = parseInt(parts[0], 10);
        const decPart = parseInt(parts[1], 10);
        if (decPart === 0) return numberToArabicWords(intPart);
        return `${numberToArabicWords(intPart)} فاصلة ${numberToArabicWords(decPart)}`;
    }

    const ones = [
        '', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة',
        'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر',
        'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'
    ];
    const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
    const hundreds = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

    function convertBelowThousand(n) {
        if (n === 0) return '';
        if (n < 20) return ones[n];
        if (n < 100) {
            const t = Math.floor(n / 10);
            const o = n % 10;
            return o === 0 ? tens[t] : `${ones[o]} و${tens[t]}`;
        }
        const h = Math.floor(n / 100);
        const rem = n % 100;
        return rem === 0 ? hundreds[h] : `${hundreds[h]} و${convertBelowThousand(rem)}`;
    }

    if (num < 1000) return convertBelowThousand(num);

    const thousands = Math.floor(num / 1000);
    const remainder = num % 1000;
    let thousandText = '';
    if (thousands === 1) thousandText = 'ألف';
    else if (thousands === 2) thousandText = 'ألفان';
    else if (thousands >= 3 && thousands <= 10) thousandText = `${ones[thousands]} آلاف`;
    else thousandText = `${convertBelowThousand(thousands)} ألف`;

    return remainder === 0 ? thousandText : `${thousandText} و${convertBelowThousand(remainder)}`;
}

function getPredikat(score) {
    if (score === null || score === undefined || score === '') return { id: '-', ar: '-' };
    const n = parseFloat(score);
    if (n >= 90) return { id: 'Mumtaz (Istimewa)', ar: 'ممتاز' };
    if (n >= 80) return { id: 'Jayyid Jiddan (Sangat Baik)', ar: 'جيد جداً' };
    if (n >= 70) return { id: 'Jayyid (Baik)', ar: 'جيد' };
    if (n >= 60) return { id: 'Maqbul (Cukup)', ar: 'مقبول' };
    return { id: 'Rasib (Kurang)', ar: 'راسب' };
}

function getHurufSikapLabel(grade) {
    const g = (grade || 'A').toUpperCase();
    const map = {
        'A': { id: 'A (Sangat Baik)', ar: 'أ (ممتاز)' },
        'B': { id: 'B (Baik)', ar: 'ب (جيد)' },
        'C': { id: 'C (Cukup)', ar: 'ج (مقبول)' },
        'D': { id: 'D (Kurang)', ar: 'د (راسب)' }
    };
    return map[g] || map['A'];
}

function translateKelasToArabic(kelas) {
    if (!kelas) return '-';
    const k = kelas.toUpperCase();
    if (k.includes('7 MTS')) return 'السابع (أ) - المرحلة الثانوية';
    if (k.includes('8 MTS')) return 'الثامن (أ) - المرحلة الثانوية';
    if (k.includes('9 MTS')) return 'التاسع (أ) - المرحلة الثانوية';
    if (k.includes('10 MA')) return 'العاشر (أ) - المرحلة العالية';
    if (k.includes('11 MA')) return 'الحادي عشر (أ) - المرحلة العالية';
    if (k.includes('12 MA')) return 'الثاني عشر (أ) - المرحلة العالية';
    return toArabicDigits(kelas);
}

// =========================================================================
// 3. STATE DATA APLIKASI & PENYIMPANAN LOKAL (LOCALSTORAGE)
// =========================================================================
let supabaseClient = null;
let isSupabaseConnected = false;
let currentUser = null;

let appState = {
    settings: {
        logoDataUrl: '',
        tahunPelajaran: '2026/2027',
        semester: 'Ganjil',
        tempatId: 'Bandung',
        tempatAr: 'باندونج',
        tanggalId: '20 Desember 2026',
        kepalaMtsId: 'KH. Ahmad Nurul Chalik, Lc., M.A.',
        kepalaMtsAr: 'الشيخ أحمد نور الخالق، الماجستير',
        kepalaMaId: 'Ust. H. Sulaiman Al-Hafidz, M.Pd.I',
        kepalaMaAr: 'الأستاذ الحاج سليمان الحافظ، الماجستير',
        waliKelasMap: {
            '7 MTs A': { id: 'Ust. Muhammad Zaydan, Lc.', ar: 'الأستاذ محمد زيدان' },
            '8 MTs A': { id: 'Ustzh. Fatimah Az-Zahra, S.Pd.I', ar: 'الأستاذة فاطمة الزهراء' },
            '9 MTs A': { id: 'Ust. Abdullah Azzam, S.Ag.', ar: 'الأستاذ عبد الله عزام' },
            '10 MA A': { id: 'Ust. Abdurrahman Wahid, Lc.', ar: 'الأستاذ عبد الرحمن وحيد' },
            '11 MA A': { id: 'Ustzh. Khadijah Al-Kubra, M.Pd.', ar: 'الأستاذة خديجة الكبرى' },
            '12 MA A': { id: 'Ust. Ibrahim Al-Khalil, Lc.', ar: 'الأستاذ إبراهيم الخليل' }
        }
    },
    users: [
        { id: 'u1', name: 'Admin Pesantren Nurul Chalik', username: 'admin', password: '123', role: 'admin', assigned_mapel: ['ALL'], assigned_kelas: 'ALL' },
        { id: 'u2', name: 'Ustadz Muhammad Zaydan, Lc.', username: 'guru1', password: '123', role: 'guru', assigned_mapel: ['NHW', 'SRF', 'FQH'], assigned_kelas: '' },
        { id: 'u3', name: 'Ustadzah Fatimah Az-Zahra, S.Pd.I', username: 'guru2', password: '123', role: 'guru', assigned_mapel: ['QRN', 'HDS', 'TRK'], assigned_kelas: '' },
        { id: 'u4', name: 'Ust. Muhammad Zaydan (Wali 7 MTs A)', username: 'wali7a', password: '123', role: 'walikelas', assigned_mapel: [], assigned_kelas: '7 MTs A' },
        { id: 'u5', name: 'Ust. Abdurrahman Wahid (Wali 10 MA A)', username: 'wali10a', password: '123', role: 'walikelas', assigned_mapel: [], assigned_kelas: '10 MA A' }
    ],
    santri: [
        { nis: '2026001', nama_id: 'Ahmad Fauzan Al-farisi', nama_ar: 'أحمد فوزان الفارسي', jenjang: 'MTs', kelas: '7 MTs A', wali_kelas_id: 'Ust. Muhammad Zaydan, Lc.', wali_kelas_ar: 'الأستاذ محمد زيدان' },
        { nis: '2026002', nama_id: 'Muhammad Rafiqi', nama_ar: 'محمد رفيقي', jenjang: 'MTs', kelas: '7 MTs A', wali_kelas_id: 'Ust. Muhammad Zaydan, Lc.', wali_kelas_ar: 'الأستاذ محمد زيدان' },
        { nis: '2026003', nama_id: 'Aisyah Humaira Putri', nama_ar: 'عائشة حميراء فوتري', jenjang: 'MTs', kelas: '8 MTs A', wali_kelas_id: 'Ustzh. Fatimah Az-Zahra, S.Pd.I', wali_kelas_ar: 'الأستاذة فاطمة الزهراء' },
        { nis: '2026004', nama_id: 'Zaidan Abdul Hakim', nama_ar: 'زيدان عبد الحكيم', jenjang: 'MA', kelas: '10 MA A', wali_kelas_id: 'Ust. Abdurrahman Wahid, Lc.', wali_kelas_ar: 'الأستاذ عبد الرحمن وحيد' },
        { nis: '2026005', nama_id: 'Siti Khadijah Kubra', nama_ar: 'ستي خديجة الكبرى', jenjang: 'MA', kelas: '11 MA A', wali_kelas_id: 'Ustzh. Khadijah Al-Kubra, M.Pd.', wali_kelas_ar: 'الأستاذة خديجة الكبرى' }
    ],
    mapel: [
        { kode: 'QRN', nama_id: 'Al-Qur\'an & Tajwid', nama_ar: 'القرآن الكريم والتجويد', kkm: 75, guru_id: 'u3' },
        { kode: 'HDS', nama_id: 'Ilmu Hadits (Arba\'in)', nama_ar: 'الحديث الشريف', kkm: 70, guru_id: 'u3' },
        { kode: 'NHW', nama_id: 'Ilmu Nahwu (Jurumiyah)', nama_ar: 'علم النحو', kkm: 70, guru_id: 'u2' },
        { kode: 'SRF', nama_id: 'Ilmu Sharaf (Amtsilah)', nama_ar: 'علم الصرف', kkm: 70, guru_id: 'u2' },
        { kode: 'FQH', nama_id: 'Fiqih Ibadah (Safinah)', nama_ar: 'الفقه الإسلامي', kkm: 75, guru_id: 'u2' },
        { kode: 'TRK', nama_id: 'Tarikh Islam / Sirah', nama_ar: 'التاريخ الإسلامي', kkm: 70, guru_id: 'u3' }
    ],
    nilai: [
        { id: '2026001_QRN', nis: '2026001', kode_mapel: 'QRN', nilai: 92 },
        { id: '2026001_HDS', nis: '2026001', kode_mapel: 'HDS', nilai: 88 },
        { id: '2026001_NHW', nis: '2026001', kode_mapel: 'NHW', nilai: 85 },
        { id: '2026001_SRF', nis: '2026001', kode_mapel: 'SRF', nilai: 90 },
        { id: '2026001_FQH', nis: '2026001', kode_mapel: 'FQH', nilai: 94 },
        { id: '2026001_TRK', nis: '2026001', kode_mapel: 'TRK', nilai: 87 },
        { id: '2026004_QRN', nis: '2026004', kode_mapel: 'QRN', nilai: 91 },
        { id: '2026004_NHW', nis: '2026004', kode_mapel: 'NHW', nilai: 89 }
    ],
    sikapAbsensi: [
        { nis: '2026001', sakit: 1, izin: 0, alpa: 0, akhlak: 'A', kerajinan: 'A', kebersihan: 'A' },
        { nis: '2026002', sakit: 0, izin: 2, alpa: 0, akhlak: 'A', kerajinan: 'B', kebersihan: 'A' },
        { nis: '2026003', sakit: 0, izin: 0, alpa: 0, akhlak: 'A', kerajinan: 'A', kebersihan: 'A' },
        { nis: '2026004', sakit: 1, izin: 1, alpa: 0, akhlak: 'B', kerajinan: 'A', kebersihan: 'B' },
        { nis: '2026005', sakit: 0, izin: 0, alpa: 0, akhlak: 'A', kerajinan: 'A', kebersihan: 'A' }
    ]
};

function saveStateToLocalStorage() {
    try {
        localStorage.setItem('nurul_chalik_app_state', JSON.stringify(appState));
    } catch (e) {
        console.error('Gagal menyimpan ke localStorage:', e);
    }
}

function loadStateFromLocalStorage() {
    try {
        const saved = localStorage.getItem('nurul_chalik_app_state');
        if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed && Array.isArray(parsed.santri) && Array.isArray(parsed.mapel)) {
                appState = {
                    ...appState,
                    ...parsed,
                    settings: { ...appState.settings, ...(parsed.settings || {}) }
                };
            }
        } else {
            saveStateToLocalStorage();
        }
    } catch (e) {
        console.error('Gagal memuat dari localStorage:', e);
    }
}

// =========================================================================
// 4. UI NOTIFIKASI & MODAL
// =========================================================================
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const bg = type === 'success' ? 'bg-emerald-800 border-emerald-600' :
               type === 'error' ? 'bg-rose-700 border-rose-500' : 'bg-slate-800 border-slate-600';
    const icon = type === 'success' ? 'fa-check-circle' :
                 type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle';

    toast.className = `${bg} text-white px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2.5 transform transition-all duration-300 translate-y-2 opacity-0 pointer-events-auto`;
    toast.innerHTML = `<i class="fas ${icon} text-sm"></i><span>${message}</span>`;
    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
    });

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

function openModal(htmlContent) {
    const overlay = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    if (!overlay || !content) return;
    content.innerHTML = htmlContent;
    overlay.classList.remove('hidden');
    overlay.classList.add('flex');
}

function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    if (!overlay) return;
    overlay.classList.add('hidden');
    overlay.classList.remove('flex');
}

// =========================================================================
// 5. AUTENTIKASI & NAVIGASI ROLE
// =========================================================================
function quickLogin(username, password) {
    const uEl = document.getElementById('login-username');
    const pEl = document.getElementById('login-password');
    if (uEl) uEl.value = username;
    if (pEl) pEl.value = password;
    handleLogin(new Event('submit'));
}

function handleLogin(e) {
    if (e) e.preventDefault();
    const userInp = document.getElementById('login-username').value.trim();
    const passInp = document.getElementById('login-password').value.trim();

    const found = appState.users.find(u => u.username === userInp && u.password === passInp);
    if (!found) {
        showToast('Username atau kata sandi salah!', 'error');
        return;
    }

    currentUser = found;
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    document.getElementById('sidebar-user-name').textContent = currentUser.name;
    const roleBadge = document.getElementById('sidebar-user-role');
    const roleLabels = {
        admin: 'Administrator',
        guru: 'Guru / Ustadz',
        walikelas: `Wali Kelas (${currentUser.assigned_kelas || '-'})`
    };
    roleBadge.textContent = roleLabels[currentUser.role] || 'Pengguna';
    roleBadge.className = currentUser.role === 'admin'
        ? 'inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500 text-emerald-950'
        : currentUser.role === 'walikelas'
        ? 'inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-400 text-emerald-950'
        : 'inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-400 text-slate-950';

    document.querySelectorAll('.admin-only').forEach(el => {
        if (currentUser.role === 'admin') el.classList.remove('hidden');
        else el.classList.add('hidden');
    });

    const navNilai = document.querySelector('[data-tab="nilai"]');
    const navSikap = document.querySelector('[data-tab="sikap"]');
    const navRaport = document.querySelector('[data-tab="raport"]');

    if (currentUser.role === 'guru') {
        if (navNilai) navNilai.classList.remove('hidden');
        if (navSikap) navSikap.classList.add('hidden');
        if (navRaport) navRaport.classList.add('hidden');
    } else if (currentUser.role === 'walikelas') {
        if (navNilai) navNilai.classList.add('hidden');
        if (navSikap) navSikap.classList.remove('hidden');
        if (navRaport) navRaport.classList.remove('hidden');
    } else {
        if (navNilai) navNilai.classList.remove('hidden');
        if (navSikap) navSikap.classList.remove('hidden');
        if (navRaport) navRaport.classList.remove('hidden');
    }

    refreshAllViews();
    switchTab('dashboard');
    showToast(`Ahlan wa Sahlan, ${currentUser.name}!`);
}

function handleLogout() {
    currentUser = null;
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    showToast('Anda telah keluar dari sistem.', 'info');
}

function switchTab(tabId) {
    document.querySelectorAll('.tab-content').forEach(sec => sec.classList.add('hidden'));
    const target = document.getElementById(`tab-${tabId}`);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-btn').forEach(btn => {
        if (btn.dataset.tab === tabId) {
            btn.classList.remove('text-emerald-200', 'hover:bg-emerald-900');
            btn.classList.add('bg-emerald-800', 'text-white');
        } else {
            btn.classList.remove('bg-emerald-800', 'text-white');
            btn.classList.add('text-emerald-200', 'hover:bg-emerald-900');
        }
    });

    const titles = {
        dashboard: 'Dashboard Utama',
        santri: 'Data Santri & Input Massal',
        mapel: 'Mata Pelajaran (Bilingual)',
        nilai: 'Input Nilai Santri & Massal',
        sikap: 'Kehadiran & Akhlak Siswa',
        raport: 'Cetak & Download Raport Bilingual',
        pengaturan: 'Pengaturan Madrasah & Logo',
        users: 'Manajemen Akun Guru & Admin',
        supabase: 'Integrasi Database Supabase'
    };
    const titleEl = document.getElementById('page-title');
    const subtitleEl = document.getElementById('page-subtitle');
    if (titleEl) titleEl.textContent = titles[tabId] || 'E-Raport';
    if (subtitleEl) subtitleEl.textContent = `Tahun Pelajaran ${appState.settings.tahunPelajaran} • Semester ${appState.settings.semester}`;

    if (tabId === 'nilai') populateMapelDropdownForUser();
    if (tabId === 'sikap') renderSikapInputGrid();
    if (tabId === 'raport') populateSantriRaportDropdown();
    if (tabId === 'pengaturan') renderMadrasahSettingsForm();
    if (tabId === 'users') renderUsersTable();
}

function refreshAllViews() {
    updateDashboardStats();
    renderSantriTable();
    renderMapelTable();
    populateMapelDropdownForUser();
    renderGradeInputGrid();
    renderSikapInputGrid();
    populateSantriRaportDropdown();
    renderUsersTable();
    renderMadrasahSettingsForm();
}

function updateDashboardStats() {
    const sEl = document.getElementById('stat-santri');
    const mEl = document.getElementById('stat-mapel');
    const gEl = document.getElementById('stat-guru');
    const nEl = document.getElementById('stat-nilai');
    if (sEl) sEl.textContent = appState.santri.length;
    if (mEl) mEl.textContent = appState.mapel.length;
    if (gEl) gEl.textContent = appState.users.filter(u => u.role === 'guru').length;
    if (nEl) nEl.textContent = appState.nilai.length;
}

function runArabicNumberSimulator() {
    const simInput = document.getElementById('sim-number');
    if (!simInput) return;
    const val = simInput.value;
    document.getElementById('sim-arabic-digits').textContent = toArabicDigits(val);
    document.getElementById('sim-arabic-words').textContent = numberToArabicWords(val);
}

// =========================================================================
// 6. MANAJEMEN DATA SANTRI & INPUT MASSAL
// =========================================================================
function renderSantriTable() {
    const tbody = document.getElementById('table-santri-body');
    if (!tbody) return;
    const search = (document.getElementById('search-santri')?.value || '').toLowerCase();
    const kelasFilter = document.getElementById('filter-kelas-santri')?.value || 'ALL';

    const filtered = appState.santri.filter(s => {
        const matchSearch = s.nama_id.toLowerCase().includes(search) || s.nis.toLowerCase().includes(search) || s.nama_ar.includes(search);
        const matchKelas = kelasFilter === 'ALL' || s.kelas === kelasFilter;
        return matchSearch && matchKelas;
    });

    tbody.innerHTML = filtered.map(s => `
        <tr class="hover:bg-slate-50 transition">
            <td class="p-3.5 font-mono text-xs font-bold text-emerald-800">${s.nis}</td>
            <td class="p-3.5 font-semibold text-slate-900">${s.nama_id}</td>
            <td class="p-3.5 text-right font-arabic text-lg font-bold text-slate-800">${s.nama_ar}</td>
            <td class="p-3.5"><span class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200">${s.kelas}</span></td>
            <td class="p-3.5 text-xs text-slate-600">${s.wali_kelas_id || '-'}</td>
            <td class="p-3.5 text-center">
                <button type="button" onclick="deleteSantri('${s.nis}')" class="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition" title="Hapus Santri"><i class="fas fa-trash-alt"></i></button>
            </td>
        </tr>
    `).join('');
}

function openAddSantriModal() {
    openModal(`
        <div class="flex justify-between items-center mb-4 pb-3 border-b">
            <h3 class="font-bold text-lg text-slate-800">Tambah Data Santri Baru (MTs / MA)</h3>
            <button type="button" onclick="closeModal()" class="text-slate-400 hover:text-slate-600"><i class="fas fa-times"></i></button>
        </div>
        <form onsubmit="submitSingleSantri(event)" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">NIS (Nomor Induk Santri)</label>
                    <input type="text" id="new-santri-nis" required placeholder="Contoh: 2026006" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Jenjang & Kelas</label>
                    <select id="new-santri-kelas" onchange="autoFillWaliKelasModal()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
                        <optgroup label="MTs">
                            <option value="7 MTs A">7 MTs A</option>
                            <option value="8 MTs A">8 MTs A</option>
                            <option value="9 MTs A">9 MTs A</option>
                        </optgroup>
                        <optgroup label="MA">
                            <option value="10 MA A">10 MA A</option>
                            <option value="11 MA A">11 MA A</option>
                            <option value="12 MA A">12 MA A</option>
                        </optgroup>
                    </select>
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Nama Santri (Huruf Latin)</label>
                <input type="text" id="new-santri-nama-id" required placeholder="Contoh: Abdurrahman" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Nama Santri (Huruf Arab / بالعربية)</label>
                <input type="text" id="new-santri-nama-ar" required placeholder="مثال: عبد الرحمن" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-lg font-arabic text-right">
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Wali Kelas (Indonesia)</label>
                    <input type="text" id="new-santri-wali-id" value="Ust. Muhammad Zaydan, Lc." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Wali Kelas (Arab)</label>
                    <input type="text" id="new-santri-wali-ar" value="الأستاذ محمد زيدان" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-arabic text-right">
                </div>
            </div>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold">Simpan Santri</button>
            </div>
        </form>
    `);
}

function autoFillWaliKelasModal() {
    const kls = document.getElementById('new-santri-kelas').value;
    const wali = appState.settings.waliKelasMap[kls];
    if (wali) {
        document.getElementById('new-santri-wali-id').value = wali.id;
        document.getElementById('new-santri-wali-ar').value = wali.ar;
    }
}

async function submitSingleSantri(e) {
    e.preventDefault();
    const kelasVal = document.getElementById('new-santri-kelas').value;
    const jenjangVal = kelasVal.includes('MA') ? 'MA' : 'MTs';
    const newS = {
        nis: document.getElementById('new-santri-nis').value.trim(),
        nama_id: document.getElementById('new-santri-nama-id').value.trim(),
        nama_ar: document.getElementById('new-santri-nama-ar').value.trim(),
        jenjang: jenjangVal,
        kelas: kelasVal,
        wali_kelas_id: document.getElementById('new-santri-wali-id').value.trim(),
        wali_kelas_ar: document.getElementById('new-santri-wali-ar').value.trim()
    };

    if (appState.santri.some(s => s.nis === newS.nis)) {
        showToast('NIS sudah terdaftar!', 'error');
        return;
    }

    appState.santri.push(newS);
    saveStateToLocalStorage();

    if (isSupabaseConnected && supabaseClient) {
        const { error } = await supabaseClient.from('nc_santri').upsert(newS, { onConflict: 'nis' });
        if (error) {
            showToast(`Tersimpan lokal, gagal ke cloud: ${error.message}`, 'error');
        }
    }
    closeModal();
    refreshAllViews();
    showToast('Santri berhasil ditambahkan!');
}

function openBulkSantriModal() {
    openModal(`
        <div class="flex justify-between items-center mb-4 pb-3 border-b">
            <h3 class="font-bold text-lg text-slate-800"><i class="fas fa-file-import text-amber-500 mr-2"></i>Input Massal Data Santri</h3>
            <button type="button" onclick="closeModal()" class="text-slate-400 hover:text-slate-600"><i class="fas fa-times"></i></button>
        </div>
        <div class="space-y-4">
            <div class="bg-amber-50 border border-amber-200 p-3.5 rounded-xl text-xs text-amber-900 space-y-1">
                <p class="font-bold">Format Kolom (Pisahkan dengan koma <code>,</code> atau Tab):</p>
                <p class="font-mono text-[11px]">NIS, Nama Indonesia, Nama Arab, Kelas</p>
            </div>
            <textarea id="bulk-santri-text" rows="7" placeholder="Tempel data santri dari Excel..."
                class="w-full p-3.5 rounded-xl border border-slate-300 font-mono text-xs focus:border-emerald-600 outline-none">2026010, Sulaiman Al-Hafidz, سليمان الحافظ, 10 MA A
2026011, Fatimah Az-Zahra, فاطمة الزهراء, 7 MTs A</textarea>
            <div class="flex justify-end gap-2">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
                <button type="button" onclick="processBulkSantri()" class="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold">Proses Impor</button>
            </div>
        </div>
    `);
}

async function processBulkSantri() {
    const raw = document.getElementById('bulk-santri-text').value.trim();
    if (!raw) return;

    const lines = raw.split('\n');
    let count = 0;
    const toUpsert = [];

    lines.forEach(line => {
        const cols = line.includes('\t') ? line.split('\t') : line.split(',');
        if (cols.length >= 4) {
            const nis = cols[0].trim();
            const nama_id = cols[1].trim();
            const nama_ar = cols[2].trim();
            const kelas = cols[3].trim();
            const jenjang = kelas.includes('MA') ? 'MA' : 'MTs';
            const wk = appState.settings.waliKelasMap[kelas] || { id: 'Ust. Muhammad Zaydan, Lc.', ar: 'الأستاذ محمد زيدان' };
            if (nis && nama_id) {
                const obj = { nis, nama_id, nama_ar: nama_ar || nama_id, jenjang, kelas, wali_kelas_id: wk.id, wali_kelas_ar: wk.ar };
                const idx = appState.santri.findIndex(s => s.nis === nis);
                if (idx > -1) appState.santri[idx] = obj;
                else appState.santri.push(obj);
                toUpsert.push(obj);
                count++;
            }
        }
    });

    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient && toUpsert.length > 0) {
        const { error } = await supabaseClient.from('nc_santri').upsert(toUpsert, { onConflict: 'nis' });
        if (error) showToast(`Gagal impor ke cloud: ${error.message}`, 'error');
    }

    closeModal();
    refreshAllViews();
    showToast(`${count} data santri berhasil diimpor!`);
}

async function deleteSantri(nis) {
    appState.santri = appState.santri.filter(s => s.nis !== nis);
    appState.nilai = appState.nilai.filter(n => n.nis !== nis);
    appState.sikapAbsensi = appState.sikapAbsensi.filter(x => x.nis !== nis);
    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient) {
        await supabaseClient.from('nc_santri').delete().eq('nis', nis);
    }
    refreshAllViews();
    showToast('Data santri dihapus.', 'info');
}

// =========================================================================
// 7. MANAJEMEN MATA PELAJARAN
// =========================================================================
function renderMapelTable() {
    const tbody = document.getElementById('table-mapel-body');
    if (!tbody) return;

    tbody.innerHTML = appState.mapel.map(m => {
        const guru = appState.users.find(u => u.id === m.guru_id);
        return `
            <tr class="hover:bg-slate-50 transition">
                <td class="p-3.5 font-mono text-xs font-bold text-amber-700">${m.kode}</td>
                <td class="p-3.5 font-semibold text-slate-900">${m.nama_id}</td>
                <td class="p-3.5 text-right font-arabic text-lg font-bold text-slate-800">${m.nama_ar}</td>
                <td class="p-3.5 text-center font-bold">${m.kkm}</td>
                <td class="p-3.5 text-xs text-slate-600">${guru ? guru.name : 'Semua Guru'}</td>
                <td class="p-3.5 text-center">
                    <button type="button" onclick="deleteMapel('${m.kode}')" class="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

function openAddMapelModal() {
    const guruOptions = appState.users.filter(u => u.role === 'guru').map(g => `<option value="${g.id}">${g.name}</option>`).join('');

    openModal(`
        <div class="flex justify-between items-center mb-4 pb-3 border-b">
            <h3 class="font-bold text-lg text-slate-800">Tambah Mata Pelajaran Bilingual</h3>
            <button type="button" onclick="closeModal()" class="text-slate-400 hover:text-slate-600"><i class="fas fa-times"></i></button>
        </div>
        <form onsubmit="submitMapel(event)" class="space-y-4">
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Kode Mapel</label>
                    <input type="text" id="new-mapel-kode" required placeholder="Contoh: BLG" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm uppercase">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">KKM</label>
                    <input type="number" id="new-mapel-kkm" value="75" min="0" max="100" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm">
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Nama (Bahasa Indonesia)</label>
                <input type="text" id="new-mapel-id" required placeholder="Contoh: Ilmu Balaghah" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Nama (Bahasa Arab)</label>
                <input type="text" id="new-mapel-ar" required placeholder="مثال: علم البلاغة" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-lg font-arabic text-right">
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Guru Pengampu</label>
                <select id="new-mapel-guru" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">${guruOptions}</select>
            </div>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold">Simpan Mapel</button>
            </div>
        </form>
    `);
}

async function submitMapel(e) {
    e.preventDefault();
    const kode = document.getElementById('new-mapel-kode').value.trim().toUpperCase();
    const guru_id = document.getElementById('new-mapel-guru').value;
    const newM = {
        kode,
        nama_id: document.getElementById('new-mapel-id').value.trim(),
        nama_ar: document.getElementById('new-mapel-ar').value.trim(),
        kkm: parseInt(document.getElementById('new-mapel-kkm').value, 10),
        guru_id
    };

    appState.mapel.push(newM);
    const g = appState.users.find(u => u.id === guru_id);
    if (g && !g.assigned_mapel.includes(kode)) g.assigned_mapel.push(kode);

    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient) {
        const { error } = await supabaseClient.from('nc_mapel').upsert(newM, { onConflict: 'kode' });
        if (error) showToast(`Gagal simpan mapel ke cloud: ${error.message}`, 'error');
    }

    closeModal();
    refreshAllViews();
    showToast('Mata pelajaran berhasil ditambahkan!');
}

async function deleteMapel(kode) {
    appState.mapel = appState.mapel.filter(m => m.kode !== kode);
    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient) {
        await supabaseClient.from('nc_mapel').delete().eq('kode', kode);
    }
    refreshAllViews();
    showToast('Mata pelajaran dihapus.', 'info');
}

// =========================================================================
// 8. INPUT NILAI & INPUT MASSAL NILAI
// =========================================================================
function getAllowedMapelForCurrentUser() {
    if (!currentUser) return [];
    if (currentUser.role === 'admin' || currentUser.assigned_mapel.includes('ALL')) return appState.mapel;
    return appState.mapel.filter(m => currentUser.assigned_mapel.includes(m.kode));
}

function populateMapelDropdownForUser() {
    const select = document.getElementById('nilai-select-mapel');
    if (!select) return;
    const allowed = getAllowedMapelForCurrentUser();

    if (allowed.length === 0) {
        select.innerHTML = `<option value="">-- Belum ada mapel --</option>`;
        return;
    }

    select.innerHTML = allowed.map(m => `<option value="${m.kode}">${m.nama_id} — (${m.nama_ar})</option>`).join('');
    renderGradeInputGrid();
}

function renderGradeInputGrid() {
    const tbody = document.getElementById('grade-input-tbody');
    if (!tbody) return;
    const kelas = document.getElementById('nilai-select-kelas').value;
    const kodeMapel = document.getElementById('nilai-select-mapel').value;
    const santriKelas = appState.santri.filter(s => s.kelas === kelas);

    if (!kodeMapel || santriKelas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-400 text-xs">Tidak ada santri atau mapel terpilih.</td></tr>`;
        return;
    }

    tbody.innerHTML = santriKelas.map(s => {
        const existing = appState.nilai.find(n => n.nis === s.nis && n.kode_mapel === kodeMapel);
        const val = existing ? existing.nilai : '';
        const pred = getPredikat(val);

        return `
            <tr class="hover:bg-slate-50">
                <td class="p-3 font-mono text-xs font-bold text-slate-600">${s.nis}</td>
                <td class="p-3">
                    <div class="font-bold text-slate-900 text-xs">${s.nama_id}</div>
                    <div class="font-arabic text-base text-emerald-800 text-right">${s.nama_ar}</div>
                </td>
                <td class="p-3 text-center">
                    <input type="number" min="0" max="100" step="0.5" value="${val}" data-nis="${s.nis}"
                        oninput="handleLiveGradeTyping(this)"
                        class="grade-input w-24 px-3 py-2 rounded-xl border border-slate-300 text-center font-bold text-emerald-900 outline-none">
                </td>
                <td class="p-3 text-center font-arabic text-2xl font-bold text-emerald-800" id="ar-num-${s.nis}">
                    ${val !== '' ? toArabicDigits(val) : '-'}
                </td>
                <td class="p-3 text-right font-arabic text-lg font-bold text-slate-800" id="ar-word-${s.nis}">
                    ${val !== '' ? numberToArabicWords(val) : '-'}
                </td>
                <td class="p-3 text-center" id="ar-pred-${s.nis}">
                    <span class="font-arabic text-base font-bold text-amber-800">${pred.ar}</span>
                </td>
            </tr>
        `;
    }).join('');
}

function handleLiveGradeTyping(inputEl) {
    const nis = inputEl.dataset.nis;
    const val = inputEl.value;
    document.getElementById(`ar-num-${nis}`).textContent = val !== '' ? toArabicDigits(val) : '-';
    document.getElementById(`ar-word-${nis}`).textContent = val !== '' ? numberToArabicWords(val) : '-';
    const pred = getPredikat(val);
    document.getElementById(`ar-pred-${nis}`).innerHTML = `<span class="font-arabic text-base font-bold text-amber-800">${pred.ar}</span>`;
}

async function saveGridGrades() {
    const kodeMapel = document.getElementById('nilai-select-mapel').value;
    if (!kodeMapel) return;

    const inputs = document.querySelectorAll('.grade-input');
    const toUpsert = [];

    inputs.forEach(inp => {
        const nis = inp.dataset.nis;
        const valStr = inp.value.trim();
        if (valStr !== '') {
            const nilaiNum = parseFloat(valStr);
            const id = `${nis}_${kodeMapel}`;
            const record = { id, nis, kode_mapel: kodeMapel, nilai: nilaiNum };
            const idx = appState.nilai.findIndex(n => n.id === id);
            if (idx > -1) appState.nilai[idx] = record;
            else appState.nilai.push(record);
            toUpsert.push(record);
        }
    });

    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient && toUpsert.length > 0) {
        const { error } = await supabaseClient.from('nc_nilai').upsert(toUpsert, { onConflict: 'id' });
        if (error) showToast(`Gagal simpan nilai ke cloud: ${error.message}`, 'error');
    }

    updateDashboardStats();
    showToast(`${toUpsert.length} nilai berhasil disimpan!`);
}

function openBulkNilaiModal() {
    const allowed = getAllowedMapelForCurrentUser();
    const mapelOpts = allowed.map(m => `<option value="${m.kode}">${m.kode} - ${m.nama_id}</option>`).join('');

    openModal(`
        <div class="flex justify-between items-center mb-4 pb-3 border-b">
            <h3 class="font-bold text-lg text-slate-800"><i class="fas fa-file-excel text-amber-500 mr-2"></i>Input Nilai Massal</h3>
            <button type="button" onclick="closeModal()" class="text-slate-400 hover:text-slate-600"><i class="fas fa-times"></i></button>
        </div>
        <div class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Mata Pelajaran</label>
                <select id="bulk-nilai-mapel" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">${mapelOpts}</select>
            </div>
            <textarea id="bulk-nilai-text" rows="7" placeholder="2026001, 95&#10;2026002, 88"
                class="w-full p-3.5 rounded-xl border border-slate-300 font-mono text-xs outline-none">2026001, 95
2026002, 89</textarea>
            <div class="flex justify-end gap-2">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
                <button type="button" onclick="processBulkNilai()" class="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold">Simpan Nilai</button>
            </div>
        </div>
    `);
}

async function processBulkNilai() {
    const kodeMapel = document.getElementById('bulk-nilai-mapel').value;
    const raw = document.getElementById('bulk-nilai-text').value.trim();
    if (!kodeMapel || !raw) return;

    const lines = raw.split('\n');
    let count = 0;
    const toUpsert = [];

    lines.forEach(line => {
        const cols = line.includes('\t') ? line.split('\t') : line.split(',');
        if (cols.length >= 2) {
            const nis = cols[0].trim();
            const nilaiNum = parseFloat(cols[1].trim());
            if (nis && !isNaN(nilaiNum)) {
                const id = `${nis}_${kodeMapel}`;
                const rec = { id, nis, kode_mapel: kodeMapel, nilai: nilaiNum };
                const idx = appState.nilai.findIndex(n => n.id === id);
                if (idx > -1) appState.nilai[idx] = rec;
                else appState.nilai.push(rec);
                toUpsert.push(rec);
                count++;
            }
        }
    });

    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient && toUpsert.length > 0) {
        const { error } = await supabaseClient.from('nc_nilai').upsert(toUpsert, { onConflict: 'id' });
        if (error) showToast(`Gagal simpan nilai ke cloud: ${error.message}`, 'error');
    }

    closeModal();
    refreshAllViews();
    showToast(`${count} nilai massal berhasil disimpan!`);
}

// =========================================================================
// 9. KEHADIRAN & AKHLAK SISWA (SET MASSAL & PER SANTRI)
// =========================================================================
function renderSikapInputGrid() {
    const tbody = document.getElementById('sikap-input-tbody');
    const selectKelas = document.getElementById('sikap-select-kelas');
    if (!tbody || !selectKelas) return;

    if (currentUser && currentUser.role === 'walikelas' && currentUser.assigned_kelas) {
        selectKelas.value = currentUser.assigned_kelas;
        selectKelas.disabled = true;
    } else {
        selectKelas.disabled = false;
    }

    const kelas = selectKelas.value || '7 MTs A';
    const santriKelas = appState.santri.filter(s => s.kelas === kelas);

    if (santriKelas.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="p-6 text-center text-slate-400 text-xs">Belum ada santri di kelas ini.</td></tr>`;
        return;
    }

    const makeGradeOptions = (selected) => ['A', 'B', 'C', 'D'].map(opt =>
        `<option value="${opt}" ${selected === opt ? 'selected' : ''}>${opt} (${opt === 'A' ? 'Sangat Baik' : opt === 'B' ? 'Baik' : opt === 'C' ? 'Cukup' : 'Kurang'})</option>`
    ).join('');

    tbody.innerHTML = santriKelas.map(s => {
        const rec = appState.sikapAbsensi.find(x => x.nis === s.nis) || {
            nis: s.nis, sakit: 0, izin: 0, alpa: 0, akhlak: 'A', kerajinan: 'A', kebersihan: 'A'
        };

        return `
            <tr class="hover:bg-slate-50" data-sikap-nis="${s.nis}">
                <td class="p-3 font-mono text-xs font-bold text-slate-600">${s.nis}</td>
                <td class="p-3">
                    <div class="font-bold text-slate-900 text-xs">${s.nama_id}</div>
                    <div class="font-arabic text-sm text-emerald-800 text-right">${s.nama_ar}</div>
                </td>
                <td class="p-2 text-center">
                    <input type="number" min="0" max="99" value="${rec.sakit}" class="inp-sakit w-16 px-2 py-1.5 rounded-lg border border-slate-300 text-center font-bold text-slate-800">
                </td>
                <td class="p-2 text-center">
                    <input type="number" min="0" max="99" value="${rec.izin}" class="inp-izin w-16 px-2 py-1.5 rounded-lg border border-slate-300 text-center font-bold text-slate-800">
                </td>
                <td class="p-2 text-center">
                    <input type="number" min="0" max="99" value="${rec.alpa}" class="inp-alpa w-16 px-2 py-1.5 rounded-lg border border-slate-300 text-center font-bold text-rose-700">
                </td>
                <td class="p-2 text-center">
                    <select class="inp-akhlak w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-emerald-900">
                        ${makeGradeOptions(rec.akhlak)}
                    </select>
                </td>
                <td class="p-2 text-center">
                    <select class="inp-kerajinan w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-emerald-900">
                        ${makeGradeOptions(rec.kerajinan)}
                    </select>
                </td>
                <td class="p-2 text-center">
                    <select class="inp-kebersihan w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-emerald-900">
                        ${makeGradeOptions(rec.kebersihan)}
                    </select>
                </td>
            </tr>
        `;
    }).join('');
}

function applyBulkSikapField(field, gradeValue) {
    if (!gradeValue) return;
    const selector = `.inp-${field}`;
    const selects = document.querySelectorAll(`#sikap-input-tbody ${selector}`);
    if (selects.length === 0) return;

    selects.forEach(sel => {
        sel.value = gradeValue;
    });

    const labels = { akhlak: 'Kelakuan / Akhlak', kerajinan: 'Kerajinan', kebersihan: 'Kebersihan' };
    showToast(`Seluruh santri kelas ini diatur ke nilai ${gradeValue} untuk aspek ${labels[field]}.`);
}

function applyAllSikapGradeA() {
    const rows = document.querySelectorAll('#sikap-input-tbody tr[data-sikap-nis]');
    if (rows.length === 0) return;

    rows.forEach(row => {
        row.querySelector('.inp-akhlak').value = 'A';
        row.querySelector('.inp-kerajinan').value = 'A';
        row.querySelector('.inp-kebersihan').value = 'A';
    });

    ['bulk-set-akhlak', 'bulk-set-kerajinan', 'bulk-set-kebersihan'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = 'A';
    });

    showToast('Seluruh aspek Kelakuan, Kerajinan, dan Kebersihan diatur ke A!');
}

async function saveGridSikap() {
    const rows = document.querySelectorAll('#sikap-input-tbody tr[data-sikap-nis]');
    const toUpsert = [];

    rows.forEach(row => {
        const nis = row.dataset.sikapNis;
        const record = {
            nis,
            sakit: parseInt(row.querySelector('.inp-sakit').value || '0', 10),
            izin: parseInt(row.querySelector('.inp-izin').value || '0', 10),
            alpa: parseInt(row.querySelector('.inp-alpa').value || '0', 10),
            akhlak: row.querySelector('.inp-akhlak').value,
            kerajinan: row.querySelector('.inp-kerajinan').value,
            kebersihan: row.querySelector('.inp-kebersihan').value
        };

        const idx = appState.sikapAbsensi.findIndex(x => x.nis === nis);
        if (idx > -1) appState.sikapAbsensi[idx] = record;
        else appState.sikapAbsensi.push(record);
        toUpsert.push(record);
    });

    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient && toUpsert.length > 0) {
        const { error } = await supabaseClient.from('nc_sikap_absensi').upsert(toUpsert, { onConflict: 'nis' });
        if (error) showToast(`Gagal simpan akhlak ke cloud: ${error.message}`, 'error');
    }

    renderRaportPreview();
    showToast(`Data kehadiran & akhlak ${toUpsert.length} santri berhasil disimpan!`);
}

// =========================================================================
// 10. PRATINJAU, CETAK & DOWNLOAD PDF RAPORT F4 PORTRAIT
// =========================================================================
function populateSantriRaportDropdown() {
    const select = document.getElementById('raport-select-santri');
    const filterJenjangEl = document.getElementById('raport-filter-jenjang');
    if (!select) return;

    let list = appState.santri;
    if (currentUser && currentUser.role === 'walikelas' && currentUser.assigned_kelas) {
        list = appState.santri.filter(s => s.kelas === currentUser.assigned_kelas);
        if (filterJenjangEl) filterJenjangEl.disabled = true;
    } else {
        if (filterJenjangEl) filterJenjangEl.disabled = false;
        const filterJenjang = filterJenjangEl?.value || 'ALL';
        list = appState.santri.filter(s => {
            if (filterJenjang === 'ALL') return true;
            const j = s.jenjang || (s.kelas.includes('MA') ? 'MA' : 'MTs');
            return j === filterJenjang;
        });
    }

    if (list.length === 0) {
        select.innerHTML = `<option value="">Tidak ada santri</option>`;
        return;
    }

    select.innerHTML = list.map(s => `<option value="${s.nis}">[${s.jenjang || 'MTs'}] ${s.nis} - ${s.nama_id} (${s.kelas})</option>`).join('');
    renderRaportPreview();
}

function renderRaportPreview() {
    const selectEl = document.getElementById('raport-select-santri');
    if (!selectEl) return;
    const nis = selectEl.value;
    const santri = appState.santri.find(s => s.nis === nis);
    if (!santri) return;

    const jenjang = santri.jenjang || (santri.kelas.includes('MA') ? 'MA' : 'MTs');
    const set = appState.settings;

    if (jenjang === 'MA') {
        document.getElementById('rep-jenjang-title-id').textContent = 'MADRASAH ALIYAH (MA) NURUL CHALIK';
        document.getElementById('rep-jenjang-title-ar').textContent = 'المدرسة العالية نور الخالق';
        document.getElementById('rep-kepala-jabatan-id').textContent = 'Kepala Madrasah Aliyah (MA)';
        document.getElementById('rep-kepala-nama-id').textContent = set.kepalaMaId;
        document.getElementById('rep-kepala-nama-ar').textContent = set.kepalaMaAr;
    } else {
        document.getElementById('rep-jenjang-title-id').textContent = 'MADRASAH TSANAWIYAH (MTs) NURUL CHALIK';
        document.getElementById('rep-jenjang-title-ar').textContent = 'المدرسة الثانوية نور الخالق';
        document.getElementById('rep-kepala-jabatan-id').textContent = 'Kepala Madrasah Tsanawiyah (MTs)';
        document.getElementById('rep-kepala-nama-id').textContent = set.kepalaMtsId;
        document.getElementById('rep-kepala-nama-ar').textContent = set.kepalaMtsAr;
    }

    const logoContainer = document.getElementById('rep-logo-container');
    if (set.logoDataUrl) {
        logoContainer.innerHTML = `<img src="${set.logoDataUrl}" alt="Logo" class="w-full h-full object-contain p-1">`;
    } else {
        logoContainer.innerHTML = `<i class="fas fa-mosque text-3xl"></i>`;
    }

    const semAr = set.semester === 'Genap' ? 'الفصل الدراسي الثاني' : 'الفصل الدراسي الأول';
    document.getElementById('rep-tapel-sem-id').textContent = `Tahun Pelajaran ${set.tahunPelajaran} • Semester ${set.semester}`;
    document.getElementById('rep-tapel-sem-ar').textContent = `العام الدراسي ${toArabicDigits(set.tahunPelajaran)} م • ${semAr}`;

    document.getElementById('rep-nama-id').textContent = santri.nama_id;
    document.getElementById('rep-nis-id').textContent = santri.nis;
    document.getElementById('rep-kelas-id').textContent = `${jenjang} / ${santri.kelas}`;

    document.getElementById('rep-nama-ar').textContent = santri.nama_ar;
    document.getElementById('rep-nis-ar').textContent = toArabicDigits(santri.nis);
    document.getElementById('rep-kelas-ar').textContent = translateKelasToArabic(santri.kelas);

    const waliKelasObj = set.waliKelasMap[santri.kelas] || { id: santri.wali_kelas_id, ar: santri.wali_kelas_ar };
    const tanggalAr = document.getElementById('raport-date-ar')?.value.trim() || '١٠ رجب ١٤٤٨ هـ';
    document.getElementById('rep-footer-place-date-ar').textContent = `${set.tempatAr}، ${tanggalAr}`;
    document.getElementById('rep-footer-place-date-id').textContent = `${set.tempatId}, ${set.tanggalId}`;
    document.getElementById('rep-walikelas-ar').textContent = waliKelasObj.ar || 'الأستاذ محمد زيدان';
    document.getElementById('rep-walikelas-id').textContent = waliKelasObj.id || 'Ust. Muhammad Zaydan, Lc.';

    const tbody = document.getElementById('rep-table-body');
    let totalNilai = 0;
    let countMapelDinilai = 0;

    tbody.innerHTML = appState.mapel.map((m, idx) => {
        const gradeObj = appState.nilai.find(n => n.nis === santri.nis && n.kode_mapel === m.kode);
        const val = gradeObj ? parseFloat(gradeObj.nilai) : null;

        if (val !== null) {
            totalNilai += val;
            countMapelDinilai++;
        }

        const valId = val !== null ? val : '-';
        const valAr = val !== null ? toArabicDigits(val) : '-';
        const wordsAr = val !== null ? numberToArabicWords(val) : 'لم يُقيَّم';
        const pred = getPredikat(val);

        return `
            <tr>
                <td class="border border-slate-800 p-1.5 text-center font-semibold">${idx + 1}</td>
                <td class="border border-slate-800 p-1.5 font-semibold text-slate-900">${m.nama_id}</td>
                <td class="border border-slate-800 p-1.5 text-center text-slate-600">${m.kkm}</td>
                <td class="border border-slate-800 p-1.5 text-center font-bold text-xs text-slate-900">${valId}</td>

                <td class="border border-slate-800 p-1.5 text-center font-arabic font-bold text-sm text-emerald-950">${valAr}</td>
                <td class="border border-slate-800 p-1.5 text-right font-arabic font-bold text-xs text-slate-800">${wordsAr}</td>
                <td class="border border-slate-800 p-1.5 text-center font-arabic font-bold text-xs">${pred.ar}</td>
                <td class="border border-slate-800 p-1.5 text-right font-arabic font-bold text-sm text-slate-900">${m.nama_ar}</td>
                <td class="border border-slate-800 p-1.5 text-center font-arabic font-bold">${toArabicDigits(idx + 1)}</td>
            </tr>
        `;
    }).join('');

    const avg = countMapelDinilai > 0 ? Math.round((totalNilai / countMapelDinilai) * 10) / 10 : 0;

    document.getElementById('rep-total-id').textContent = totalNilai;
    document.getElementById('rep-total-ar').textContent = toArabicDigits(totalNilai);
    document.getElementById('rep-total-words').textContent = numberToArabicWords(totalNilai);

    document.getElementById('rep-avg-id').textContent = avg;
    document.getElementById('rep-avg-ar').textContent = toArabicDigits(avg);
    document.getElementById('rep-avg-words').textContent = numberToArabicWords(avg);

    const sikapRec = appState.sikapAbsensi.find(x => x.nis === santri.nis) || {
        sakit: 0, izin: 0, alpa: 0, akhlak: 'A', kerajinan: 'A', kebersihan: 'A'
    };

    document.getElementById('rep-sakit-id').textContent = `${sikapRec.sakit} hari`;
    document.getElementById('rep-sakit-ar').textContent = `${toArabicDigits(sikapRec.sakit)} يوم`;

    document.getElementById('rep-izin-id').textContent = `${sikapRec.izin} hari`;
    document.getElementById('rep-izin-ar').textContent = `${toArabicDigits(sikapRec.izin)} يوم`;

    document.getElementById('rep-alpa-id').textContent = `${sikapRec.alpa} hari`;
    document.getElementById('rep-alpa-ar').textContent = `${toArabicDigits(sikapRec.alpa)} يوم`;

    const akhlakLbl = getHurufSikapLabel(sikapRec.akhlak);
    const kerajinanLbl = getHurufSikapLabel(sikapRec.kerajinan);
    const kebersihanLbl = getHurufSikapLabel(sikapRec.kebersihan);

    document.getElementById('rep-akhlak-id').textContent = akhlakLbl.id;
    document.getElementById('rep-akhlak-ar').textContent = akhlakLbl.ar;

    document.getElementById('rep-kerajinan-id').textContent = kerajinanLbl.id;
    document.getElementById('rep-kerajinan-ar').textContent = kerajinanLbl.ar;

    document.getElementById('rep-kebersihan-id').textContent = kebersihanLbl.id;
    document.getElementById('rep-kebersihan-ar').textContent = kebersihanLbl.ar;
}

function printRaportSheet() {
    renderRaportPreview();
    const element = document.getElementById('raport-printable-area');
    if (!element) return;

    const printWin = window.open('', '_blank', 'width=850,height=1150');
    if (printWin) {
        printWin.document.open();
        printWin.document.write(`
            <!DOCTYPE html>
            <html lang="id">
            <head>
                <meta charset="UTF-8">
                <title>Cetak Raport</title>
                <script src="https://cdn.tailwindcss.com"><\/script>
                <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                <style>
                    body { font-family: 'Inter', sans-serif; background: #fff; margin: 0; padding: 12px; }
                    .font-arabic { font-family: 'Amiri', serif; direction: rtl; }
                    @page { size: 215mm 330mm portrait; margin: 8mm; }
                    @media print { body { padding: 0; } #print-root { border: 2px solid #064e3b !important; box-shadow: none !important; } }
                </style>
            </head>
            <body>
                <div id="print-root" class="bg-white p-5 rounded-xl border-2 border-emerald-900 max-w-[820px] mx-auto">
                    ${element.innerHTML}
                </div>
                <script>setTimeout(() => { window.focus(); window.print(); }, 800);<\/script>
            </body>
            </html>
        `);
        printWin.document.close();
    } else {
        window.print();
    }
}

async function downloadRaportPDF() {
    renderRaportPreview();
    const element = document.getElementById('raport-printable-area');
    if (!element) return;

    const btn = document.getElementById('btn-download-pdf');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> <span>Memproses...</span>`;
    }

    const nis = document.getElementById('raport-select-santri').value;
    const santri = appState.santri.find(s => s.nis === nis);
    const filename = santri ? `Raport_${santri.jenjang || 'MTs'}_${santri.nama_id.replace(/[^a-zA-Z0-9]/g, '_')}_F4.pdf` : 'Raport_F4.pdf';

    showToast('Membuat file PDF utuh 1 halaman F4 Portrait...', 'info');

    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-10000px';
    wrapper.style.top = '0';
    wrapper.style.width = '760px';
    wrapper.style.background = '#ffffff';
    wrapper.style.zIndex = '-9999';

    const clone = element.cloneNode(true);
    clone.style.width = '760px';
    clone.style.maxWidth = '760px';
    clone.style.margin = '0';
    clone.style.padding = '16px';
    clone.style.boxSizing = 'border-box';
    clone.style.boxShadow = 'none';
    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    try {
        await new Promise(resolve => setTimeout(resolve, 200));

        const canvas = await html2canvas(clone, {
            scale: 2,
            useCORS: true,
            backgroundColor: '#ffffff',
            width: 760,
            windowWidth: 760,
            scrollX: 0,
            scrollY: 0
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.98);
        const jsPDFConstructor = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
        const pdf = new jsPDFConstructor({
            unit: 'mm',
            format: [215, 330],
            orientation: 'portrait'
        });

        const pageWidth = 215;
        const pageHeight = 330;
        const margin = 8;
        const maxW = pageWidth - (margin * 2);
        const maxH = pageHeight - (margin * 2);

        let renderW = maxW;
        let renderH = (canvas.height * renderW) / canvas.width;

        if (renderH > maxH) {
            renderH = maxH;
            renderW = (canvas.width * renderH) / canvas.height;
        }

        const offsetX = (pageWidth - renderW) / 2;
        const offsetY = margin;

        pdf.addImage(imgData, 'JPEG', offsetX, offsetY, renderW, renderH);
        pdf.save(filename);

        showToast(`Berhasil mengunduh ${filename} (1 Halaman Utuh)!`);
    } catch (err) {
        console.error(err);
        showToast('Gagal menghasilkan PDF.', 'error');
    } finally {
        document.body.removeChild(wrapper);
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<i class="fas fa-file-pdf"></i> <span>Download PDF</span>`;
        }
    }
}

// =========================================================================
// 11. PENGATURAN MADRASAH, LOGO & PEJABAT
// =========================================================================
function renderMadrasahSettingsForm() {
    const set = appState.settings;
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val;
    };

    if (!document.getElementById('set-tahun-pelajaran')) return;

    setVal('set-tahun-pelajaran', set.tahunPelajaran);
    setVal('set-semester', set.semester);
    setVal('set-tempat-id', set.tempatId || 'Bandung');
    setVal('set-tempat-ar', set.tempatAr || 'باندونج');
    setVal('set-tanggal-id', set.tanggalId || '20 Desember 2026');
    setVal('set-kepala-mts-id', set.kepalaMtsId);
    setVal('set-kepala-mts-ar', set.kepalaMtsAr);
    setVal('set-kepala-ma-id', set.kepalaMaId);
    setVal('set-kepala-ma-ar', set.kepalaMaAr);

    const previewEl = document.getElementById('settings-logo-preview');
    if (previewEl) {
        if (set.logoDataUrl) {
            previewEl.innerHTML = `<img src="${set.logoDataUrl}" alt="Logo" class="w-full h-full object-contain p-1">`;
        } else {
            previewEl.innerHTML = `<i class="fas fa-mosque text-3xl"></i>`;
        }
    }

    const waliContainer = document.getElementById('walikelas-settings-list');
    if (!waliContainer) return;
    const classes = Object.keys(set.waliKelasMap);
    waliContainer.innerHTML = classes.map(kls => {
        const wk = set.waliKelasMap[kls];
        return `
            <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                <div class="font-bold text-xs text-emerald-800">Kelas ${kls}</div>
                <input type="text" data-wk-id="${kls}" value="${wk.id}" placeholder="Nama Wali Kelas (ID)"
                    class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
                <input type="text" data-wk-ar="${kls}" value="${wk.ar}" placeholder="اسم ولي الفصل (AR)"
                    class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-arabic text-right bg-white">
            </div>
        `;
    }).join('');
}

function handleLogoUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        appState.settings.logoDataUrl = e.target.result;
        saveStateToLocalStorage();
        renderMadrasahSettingsForm();
        renderRaportPreview();
        showToast('Logo berhasil diunggah!');
    };
    reader.readAsDataURL(file);
}

function resetLogo() {
    appState.settings.logoDataUrl = '';
    const input = document.getElementById('upload-logo-input');
    if (input) input.value = '';
    saveStateToLocalStorage();
    renderMadrasahSettingsForm();
    renderRaportPreview();
    showToast('Logo dikembalikan ke ikon bawaan.', 'info');
}

function saveMadrasahSettings(e) {
    e.preventDefault();
    appState.settings.tahunPelajaran = document.getElementById('set-tahun-pelajaran').value.trim();
    appState.settings.semester = document.getElementById('set-semester').value;
    appState.settings.tempatId = document.getElementById('set-tempat-id').value.trim();
    appState.settings.tempatAr = document.getElementById('set-tempat-ar').value.trim();
    appState.settings.tanggalId = document.getElementById('set-tanggal-id').value.trim();
    appState.settings.kepalaMtsId = document.getElementById('set-kepala-mts-id').value.trim();
    appState.settings.kepalaMtsAr = document.getElementById('set-kepala-mts-ar').value.trim();
    appState.settings.kepalaMaId = document.getElementById('set-kepala-ma-id').value.trim();
    appState.settings.kepalaMaAr = document.getElementById('set-kepala-ma-ar').value.trim();

    document.querySelectorAll('[data-wk-id]').forEach(inp => {
        const kls = inp.dataset.wkId;
        const arInp = document.querySelector(`[data-wk-ar="${kls}"]`);
        appState.settings.waliKelasMap[kls] = {
            id: inp.value.trim(),
            ar: arInp ? arInp.value.trim() : ''
        };
    });

    saveStateToLocalStorage();
    document.getElementById('page-subtitle').textContent = `Tahun Pelajaran ${appState.settings.tahunPelajaran} • Semester ${appState.settings.semester}`;
    renderRaportPreview();
    showToast('Pengaturan madrasah & wali kelas berhasil disimpan!');
}

// =========================================================================
// 12. MANAJEMEN AKUN ADMIN, GURU & WALI KELAS
// =========================================================================
function renderUsersTable() {
    const tbody = document.getElementById('table-users-body');
    if (!tbody) return;

    tbody.innerHTML = appState.users.map(u => {
        let accessBadge = '';
        if (u.role === 'admin' || u.assigned_mapel.includes('ALL')) {
            accessBadge = `<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">Semua Akses Sistem</span>`;
        } else if (u.role === 'walikelas') {
            accessBadge = `<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold"><i class="fas fa-chalkboard mr-1"></i>Wali Kelas: ${u.assigned_kelas || '-'}</span>`;
        } else {
            accessBadge = u.assigned_mapel.map(code => `<span class="inline-block mr-1 mb-1 px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-xs font-mono font-bold">${code}</span>`).join('') || '<span class="text-xs text-slate-400">Belum diatur</span>';
        }

        const roleBadgeClass = u.role === 'admin'
            ? 'bg-amber-500 text-emerald-950'
            : u.role === 'walikelas'
            ? 'bg-emerald-100 text-emerald-900'
            : 'bg-sky-100 text-sky-900';

        const roleName = u.role === 'admin' ? 'Admin' : u.role === 'walikelas' ? 'Wali Kelas' : 'Guru Mapel';

        return `
            <tr class="hover:bg-slate-50 transition">
                <td class="p-3.5 font-semibold text-slate-900">${u.name}</td>
                <td class="p-3.5 font-mono text-xs text-slate-600">${u.username}</td>
                <td class="p-3.5">
                    <span class="px-2.5 py-1 rounded-full text-xs font-bold uppercase ${roleBadgeClass}">
                        ${roleName}
                    </span>
                </td>
                <td class="p-3.5">${accessBadge}</td>
                <td class="p-3.5 text-center">
                    ${u.username !== 'admin' ? `<button type="button" onclick="deleteUser('${u.id}')" class="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition"><i class="fas fa-trash-alt"></i></button>` : '<span class="text-xs text-slate-400">Utama</span>'}
                </td>
            </tr>
        `;
    }).join('');
}

function toggleUserRoleFields() {
    const role = document.getElementById('new-user-role').value;
    const boxMapel = document.getElementById('box-assign-mapel');
    const boxKelas = document.getElementById('box-assign-kelas');
    if (role === 'walikelas') {
        boxMapel.classList.add('hidden');
        boxKelas.classList.remove('hidden');
    } else if (role === 'guru') {
        boxMapel.classList.remove('hidden');
        boxKelas.classList.add('hidden');
    } else {
        boxMapel.classList.add('hidden');
        boxKelas.classList.add('hidden');
    }
}

function openAddUserModal() {
    const mapelChecks = appState.mapel.map(m => `
        <label class="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
            <input type="checkbox" value="${m.kode}" class="user-mapel-chk rounded text-emerald-600">
            <span class="font-bold">${m.kode}</span> - <span>${m.nama_id}</span>
        </label>
    `).join('');

    const kelasOptions = Object.keys(appState.settings.waliKelasMap).map(k => `<option value="${k}">Kelas ${k}</option>`).join('');

    openModal(`
        <div class="flex justify-between items-center mb-4 pb-3 border-b">
            <h3 class="font-bold text-lg text-slate-800">Tambah Akun Guru / Wali Kelas / Admin</h3>
            <button type="button" onclick="closeModal()" class="text-slate-400 hover:text-slate-600"><i class="fas fa-times"></i></button>
        </div>
        <form onsubmit="submitUser(event)" class="space-y-4">
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Nama Lengkap & Gelar</label>
                <input type="text" id="new-user-name" required placeholder="Contoh: Ustadz Hasan Al-Banna, Lc." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm">
            </div>
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Username Login</label>
                    <input type="text" id="new-user-username" required placeholder="Contoh: wali8a" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-600 mb-1">Kata Sandi</label>
                    <input type="text" id="new-user-password" required value="123" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm">
                </div>
            </div>
            <div>
                <label class="block text-xs font-bold text-slate-600 mb-1">Peran Akun</label>
                <select id="new-user-role" onchange="toggleUserRoleFields()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="guru">Guru / Ustadz (Input Nilai Mata Pelajaran)</option>
                    <option value="walikelas">Wali Kelas (Input Kehadiran, Akhlak & Cetak Raport)</option>
                    <option value="admin">Administrator (Akses Penuh)</option>
                </select>
            </div>
            <div id="box-assign-kelas" class="hidden">
                <label class="block text-xs font-bold text-slate-600 mb-1">Pilih Kelas Binaan Wali Kelas</label>
                <select id="new-user-kelas" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">
                    ${kelasOptions}
                </select>
            </div>
            <div id="box-assign-mapel">
                <label class="block text-xs font-bold text-slate-600 mb-1.5">Hak Akses Mata Pelajaran (Untuk Guru)</label>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-1">
                    ${mapelChecks}
                </div>
            </div>
            <div class="flex justify-end gap-2 pt-3">
                <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
                <button type="submit" class="px-5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold">Buat Akun</button>
            </div>
        </form>
    `);
}

async function submitUser(e) {
    e.preventDefault();
    const role = document.getElementById('new-user-role').value;
    const username = document.getElementById('new-user-username').value.trim();

    if (appState.users.some(u => u.username === username)) {
        showToast('Username sudah digunakan!', 'error');
        return;
    }

    let assignedMapel = [];
    let assignedKelas = '';
    if (role === 'admin') {
        assignedMapel = ['ALL'];
        assignedKelas = 'ALL';
    } else if (role === 'walikelas') {
        assignedKelas = document.getElementById('new-user-kelas').value;
    } else {
        document.querySelectorAll('.user-mapel-chk:checked').forEach(chk => assignedMapel.push(chk.value));
    }

    const newUser = {
        id: 'u_' + Date.now(),
        name: document.getElementById('new-user-name').value.trim(),
        username,
        password: document.getElementById('new-user-password').value.trim(),
        role,
        assigned_mapel: assignedMapel,
        assigned_kelas: assignedKelas
    };

    appState.users.push(newUser);
    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient) {
        const { error } = await supabaseClient.from('nc_users').upsert(newUser, { onConflict: 'id' });
        if (error) showToast(`Gagal simpan akun ke cloud: ${error.message}`, 'error');
    }

    closeModal();
    refreshAllViews();
    showToast('Akun pengguna berhasil dibuat!');
}

async function deleteUser(id) {
    appState.users = appState.users.filter(u => u.id !== id);
    saveStateToLocalStorage();
    if (isSupabaseConnected && supabaseClient) {
        await supabaseClient.from('nc_users').delete().eq('id', id);
    }
    refreshAllViews();
    showToast('Akun pengguna dihapus.', 'info');
}

// =========================================================================
// 13. KONEKSI & SINKRONISASI SUPABASE
// =========================================================================
async function connectSupabase() {
    const urlInput = document.getElementById('sb-url');
    const keyInput = document.getElementById('sb-key');
    const url = (urlInput ? urlInput.value.trim() : '') || SUPABASE_PROJECT_URL;
    const key = (keyInput ? keyInput.value.trim() : '') || SUPABASE_ANON_KEY;

    if (!url || !key) {
        showToast('Masukkan Project URL dan Anon Key Supabase!', 'error');
        return;
    }

    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        showToast('Library Supabase belum dimuat.', 'error');
        return;
    }

    try {
        supabaseClient = window.supabase.createClient(url, key);
        const { data: santriData, error } = await supabaseClient.from('nc_santri').select('*');
        if (error) throw error;

        isSupabaseConnected = true;
        const dotEl = document.getElementById('db-dot');
        const lblEl = document.getElementById('db-label');
        const syncBtn = document.getElementById('btn-sync-cloud');
        if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-emerald-400';
        if (lblEl) lblEl.textContent = 'Cloud Aktif';
        if (syncBtn) syncBtn.classList.remove('hidden');

        // Jika tabel di Supabase masih kosong, unggah data lokal saat ini agar cloud sinkron
        if (!santriData || santriData.length === 0) {
            await syncAllToSupabase(true);
        } else {
            appState.santri = santriData;

            const { data: mapelData } = await supabaseClient.from('nc_mapel').select('*');
            if (mapelData && mapelData.length > 0) appState.mapel = mapelData;

            const { data: nilaiData } = await supabaseClient.from('nc_nilai').select('*');
            if (nilaiData && nilaiData.length > 0) appState.nilai = nilaiData;

            const { data: usersData } = await supabaseClient.from('nc_users').select('*');
            if (usersData && usersData.length > 0) appState.users = usersData;

            const { data: sikapData } = await supabaseClient.from('nc_sikap_absensi').select('*');
            if (sikapData && sikapData.length > 0) appState.sikapAbsensi = sikapData;
        }

        saveStateToLocalStorage();
        refreshAllViews();
        showToast('Terhubung ke Supabase & data sinkron!');
    } catch (err) {
        console.error('Supabase Connection Error:', err);
        isSupabaseConnected = false;
        const dotEl = document.getElementById('db-dot');
        const lblEl = document.getElementById('db-label');
        if (dotEl) dotEl.className = 'w-2 h-2 rounded-full bg-rose-400';
        if (lblEl) lblEl.textContent = 'Mode Lokal';
        showToast(`Supabase offline (${err.message || 'Periksa tabel SQL'}). Data tetap aman di lokal.`, 'info');
    }
}

async function syncAllToSupabase(silent = false) {
    if (!isSupabaseConnected || !supabaseClient) {
        if (!silent) showToast('Hubungkan Supabase terlebih dahulu!', 'error');
        return;
    }
    try {
        if (!silent) showToast('Mengirim data ke Supabase...', 'info');
        const resUsers = await supabaseClient.from('nc_users').upsert(appState.users, { onConflict: 'id' });
        if (resUsers.error) throw resUsers.error;

        const resSantri = await supabaseClient.from('nc_santri').upsert(appState.santri, { onConflict: 'nis' });
        if (resSantri.error) throw resSantri.error;

        const resMapel = await supabaseClient.from('nc_mapel').upsert(appState.mapel, { onConflict: 'kode' });
        if (resMapel.error) throw resMapel.error;

        const resNilai = await supabaseClient.from('nc_nilai').upsert(appState.nilai, { onConflict: 'id' });
        if (resNilai.error) throw resNilai.error;

        const resSikap = await supabaseClient.from('nc_sikap_absensi').upsert(appState.sikapAbsensi, { onConflict: 'nis' });
        if (resSikap.error) throw resSikap.error;

        if (!silent) showToast('Seluruh data berhasil disinkronkan ke Supabase!');
    } catch (err) {
        console.error('Supabase Sync Error:', err);
        if (!silent) showToast(`Gagal sinkronisasi: ${err.message || err}`, 'error');
    }
}

function copySqlScript() {
    const textarea = document.getElementById('supabase-sql-script');
    if (!textarea) return;
    textarea.select();
    document.execCommand('copy');
    showToast('Skrip SQL berhasil disalin ke clipboard!');
}

// =========================================================================
// 14. INISIALISASI SAAT HALAMAN DIMUAT
// =========================================================================
window.onload = function() {
    loadStateFromLocalStorage();
    runArabicNumberSimulator();
    refreshAllViews();

    const urlInput = document.getElementById('sb-url');
    const keyInput = document.getElementById('sb-key');
    if (urlInput) urlInput.value = SUPABASE_PROJECT_URL;
    if (keyInput) keyInput.value = SUPABASE_ANON_KEY;

    if (SUPABASE_PROJECT_URL && SUPABASE_ANON_KEY) {
        connectSupabase();
    }
};
