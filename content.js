const STORAGE_KEYS = {
    PROSES_TARIKH: 'ed_autofill_current_date', // YYYY-MM-DD
    TARIKH_MULA: 'ed_autofill_start_date',    // YYYY-MM-DD
    TARIKH_AKHIR: 'ed_autofill_end_date',      // YYYY-MM-DD
    TARIKH_CUTI: 'ed_autofill_holidays',
    NAMA_AKTIVITI: 'ed_manual_nama',
    NAMA_AKTIVITI_CUTI: 'ed_manual_nama_cuti',
    MASA_MULA: 'ed_manual_mula',
    MASA_TAMAT: 'ed_manual_tamat',
    HBH_HARI: 'ed_hbh_days'
};

const KATEGORI_BIASA = '1';
const KATEGORI_CUTI = '7';
const KATEGORI_HBH = '15';

async function getVal(key, fallback = "") {
    const data = await chrome.storage.local.get(key);
    return data[key] !== undefined ? data[key] : fallback;
}

async function setVal(key, value) {
    await chrome.storage.local.set({ [key]: value });
}

async function delVal(key) {
    await chrome.storage.local.remove(key);
}

function escapeAttr(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function parseIsoDate(isoStr) {
    if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return null;
    const [y, m, d] = isoStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) ? dt : null;
}

function toIsoDate(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function addDaysIso(isoStr, delta) {
    const dt = parseIsoDate(isoStr);
    if (!dt) return null;
    dt.setDate(dt.getDate() + delta);
    return toIsoDate(dt);
}

if (window.location.href.includes('/aktiviti/papar')) {
    getVal(STORAGE_KEYS.PROSES_TARIKH).then(val => {
        if (parseIsoDate(val)) {
            window.location.replace('https://ediary.sprm.gov.my/aktiviti/tambah');
        }
    });
}

function safeInput(selector, value) {
    const el = document.querySelector(selector);
    if (el) {
        el.value = value;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }
}

async function initGUI() {
    if (document.getElementById('autofill-panel')) return;

    const css = `
        #autofill-panel { position: fixed; top: 10px; right: 10px; z-index: 10000; background: #fff; border: 2px solid #3c8dbc; padding: 15px; border-radius: 10px; width: 340px; max-height: 92vh; overflow-y: auto; box-shadow: 0 4px 15px rgba(0,0,0,0.2); font-family: 'Segoe UI', Arial, sans-serif; }
        #autofill-panel h4 { margin: 0 0 10px 0; color: #3c8dbc; border-bottom: 1px solid #ddd; padding-bottom: 5px; font-size: 16px; }
        #autofill-panel .section-title { font-weight: bold; display: block; margin-top: 10px; margin-bottom: 4px; font-size: 13px; color: #222; }
        #autofill-panel label.field-label { font-weight: 600; display: block; margin-top: 6px; margin-bottom: 3px; font-size: 12px; color: #444; }
        #autofill-panel input[type="text"],
        #autofill-panel input[type="date"],
        #autofill-panel input[type="time"],
        #autofill-panel textarea { width: 100%; padding: 7px 8px; box-sizing: border-box; border: 1px solid #ccc; border-radius: 4px; font-size: 13px; font-family: inherit; background: #fff; }
        #autofill-panel input::placeholder, #autofill-panel textarea::placeholder { color: #b0b0b0; font-style: italic; }
        .row-2 { display: flex; gap: 6px; }
        .row-2 > div { flex: 1; }
        .hbh-days { display: flex; justify-content: space-between; gap: 6px; margin-top: 4px; margin-bottom: 6px; }
        .hbh-option { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: #222; cursor: pointer; user-select: none; }
        .hbh-option input[type="checkbox"].hbh-circle {
            appearance: none;
            -webkit-appearance: none;
            width: 14px;
            height: 14px;
            border: 1.5px solid #3c8dbc;
            border-radius: 50%;
            background: #fff;
            margin: 0;
            cursor: pointer;
            position: relative;
            flex-shrink: 0;
        }
        .hbh-option input[type="checkbox"].hbh-circle:checked {
            border-color: #3c8dbc;
            background: #fff;
        }
        .hbh-option input[type="checkbox"].hbh-circle:checked::after {
            content: "";
            position: absolute;
            top: 50%;
            left: 50%;
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #3c8dbc;
            transform: translate(-50%, -50%);
        }
        .btn-start { background: #28a745; color: white; border: none; width: 100%; padding: 10px; margin-top: 14px; font-weight: bold; cursor: pointer; border-radius: 5px; font-size: 14px; }
        .btn-stop { background: #f39c12; color: white; border: none; width: 100%; padding: 8px; margin-top: 8px; cursor: pointer; border-radius: 5px; font-weight: bold; font-size: 13px; }
        .btn-reset { background: #dc3545; color: white; border: none; width: 100%; padding: 8px; margin-top: 8px; cursor: pointer; border-radius: 5px; font-weight: bold; font-size: 13px; }
        .github-note { margin-top: 14px; font-size: 10px; color: #888; text-align: center; border-top: 1px solid #eee; padding-top: 8px; font-style: italic; }
    `;
    const styleSheet = document.createElement("style");
    styleSheet.innerText = css;
    document.head.appendChild(styleSheet);

    const savedHbhDays = await getVal(STORAGE_KEYS.HBH_HARI, []);
    const savedNama = escapeAttr(await getVal(STORAGE_KEYS.NAMA_AKTIVITI));
    const savedNamaCuti = escapeAttr(await getVal(STORAGE_KEYS.NAMA_AKTIVITI_CUTI));
    const savedTarikhMula = escapeAttr(await getVal(STORAGE_KEYS.TARIKH_MULA));
    const savedTarikhAkhir = escapeAttr(await getVal(STORAGE_KEYS.TARIKH_AKHIR));
    const savedMula = escapeAttr(await getVal(STORAGE_KEYS.MASA_MULA, '08:00'));
    const savedTamat = escapeAttr(await getVal(STORAGE_KEYS.MASA_TAMAT, '17:00'));
    const savedCuti = escapeAttr(await getVal(STORAGE_KEYS.TARIKH_CUTI));

    const panel = document.createElement('div');
    panel.id = 'autofill-panel';
    panel.innerHTML = `
        <h4>⚙️ e-Diary Auto</h4>

        <span class="section-title">1. Borang Aktiviti</span>
        <label class="field-label">Nama Aktiviti:</label>
        <input type="text" id="g_nama" placeholder="Isi maklumat aktiviti di sini..." value="${savedNama}">
        <label class="field-label">Nama Aktiviti Cuti:</label>
        <input type="text" id="g_nama_cuti" placeholder="Cth: Cuti Rehat / Cuti Sakit" value="${savedNamaCuti}">

        <span class="section-title">2. Tarikh & Masa</span>
        <div class="row-2">
            <div><label class="field-label">Tarikh Mula:</label><input type="date" id="g_tarikh_mula" value="${savedTarikhMula}"></div>
            <div><label class="field-label">Tarikh Akhir:</label><input type="date" id="g_tarikh_akhir" value="${savedTarikhAkhir}"></div>
        </div>
        <div class="row-2">
            <div><label class="field-label">Masa Mula:</label><input type="time" id="g_mula" value="${savedMula}"></div>
            <div><label class="field-label">Masa Tamat:</label><input type="time" id="g_tamat" value="${savedTamat}"></div>
        </div>

        <span class="section-title">3. Cuti/Sakit (DD/MM)</span>
        <textarea id="g_cuti" placeholder="Cth: 1/1, 05/01, 31/8..." rows="2">${savedCuti}</textarea>

        <span class="section-title">4. Hari Bekerja Hibrid (HBH)</span>
        <div class="hbh-days">
            <label class="hbh-option"><input type="checkbox" class="hbh-circle" name="hbh_day" value="2"> Selasa</label>
            <label class="hbh-option"><input type="checkbox" class="hbh-circle" name="hbh_day" value="3"> Rabu</label>
            <label class="hbh-option"><input type="checkbox" class="hbh-circle" name="hbh_day" value="4"> Khamis</label>
        </div>

        <button id="btn_mula" class="btn-start">SIMPAN & JALANKAN</button>
        <div class="row-2">
            <button id="btn_stop" class="btn-stop">HENTI</button>
            <button id="btn_reset" class="btn-reset">RESET</button>
        </div>

        <div class="github-note">github.com/fahmieabdrahim</div>
    `;
    document.body.appendChild(panel);

    let activeHbhSelection = Array.isArray(savedHbhDays)
        ? savedHbhDays.map(d => parseInt(d, 10)).filter(d => [2, 3, 4].includes(d)).slice(0, 2)
        : [];

    const hbhInputs = Array.from(document.querySelectorAll('input[name="hbh_day"]'));

    function syncHbhVisuals() {
        hbhInputs.forEach(cb => {
            const val = parseInt(cb.value, 10);
            cb.checked = activeHbhSelection.includes(val);
        });
    }

    syncHbhVisuals();

    hbhInputs.forEach(cb => {
        cb.addEventListener('change', () => {
            const val = parseInt(cb.value, 10);

            if (cb.checked) {
                if (activeHbhSelection.includes(val)) return;

                if (activeHbhSelection.length >= 2) {
                    cb.checked = false;
                    alert("Anda hanya boleh memilih maksimum 2 hari HBH sahaja.");
                    return;
                }

                activeHbhSelection.push(val);
            } else {
                activeHbhSelection = activeHbhSelection.filter(item => item !== val);
            }

            syncHbhVisuals();
        });
    });

    document.getElementById('btn_mula').onclick = async () => {
        const tarikhMula = document.getElementById('g_tarikh_mula').value;
        const tarikhAkhir = document.getElementById('g_tarikh_akhir').value;

        const dtMula = parseIsoDate(tarikhMula);
        const dtAkhir = parseIsoDate(tarikhAkhir);

        if (!dtMula || !dtAkhir) {
            alert("Sila pilih Tarikh Mula dan Tarikh Akhir.");
            return;
        }
        if (dtMula > dtAkhir) {
            alert("Tarikh Mula tidak boleh melebihi Tarikh Akhir.");
            return;
        }

        await setVal(STORAGE_KEYS.NAMA_AKTIVITI, document.getElementById('g_nama').value);
        await setVal(STORAGE_KEYS.NAMA_AKTIVITI_CUTI, document.getElementById('g_nama_cuti').value);
        await setVal(STORAGE_KEYS.TARIKH_MULA, tarikhMula);
        await setVal(STORAGE_KEYS.TARIKH_AKHIR, tarikhAkhir);
        await setVal(STORAGE_KEYS.MASA_MULA, document.getElementById('g_mula').value);
        await setVal(STORAGE_KEYS.MASA_TAMAT, document.getElementById('g_tamat').value);
        await setVal(STORAGE_KEYS.TARIKH_CUTI, document.getElementById('g_cuti').value);
        await setVal(STORAGE_KEYS.HBH_HARI, activeHbhSelection);
        await setVal(STORAGE_KEYS.PROSES_TARIKH, tarikhMula);
        window.location.replace('https://ediary.sprm.gov.my/aktiviti/tambah');
    };

    document.getElementById('btn_stop').onclick = async () => {
        await delVal(STORAGE_KEYS.PROSES_TARIKH);
        alert("Proses dihentikan.");
        location.reload();
    };

    document.getElementById('btn_reset').onclick = async () => {
        if (confirm("Padam semua tetapan?")) {
            await chrome.storage.local.clear();
            await setVal(STORAGE_KEYS.MASA_MULA, "08:00");
            await setVal(STORAGE_KEYS.MASA_TAMAT, "17:00");
            location.reload();
        }
    };
}

async function proses() {
    const currentIso = await getVal(STORAGE_KEYS.PROSES_TARIKH, "");
    const endIso = await getVal(STORAGE_KEYS.TARIKH_AKHIR, "");

    const dateObj = parseIsoDate(currentIso);
    const endObj = parseIsoDate(endIso);

    if (!dateObj || !endObj) return;

    if (dateObj > endObj) {
        await delVal(STORAGE_KEYS.PROSES_TARIKH);
        alert("Selesai!");
        return;
    }

    const day = dateObj.getDate();
    const month = dateObj.getMonth() + 1;
    const dayOfWeek = dateObj.getDay();
    const nextIso = addDaysIso(currentIso, 1);

    if (dayOfWeek === 0 || dayOfWeek === 6) {
        await setVal(STORAGE_KEYS.PROSES_TARIKH, nextIso);
        location.reload();
        return;
    }

    const inputCuti = await getVal(STORAGE_KEYS.TARIKH_CUTI, "");
    const senaraiCutiBersih = inputCuti.split(',').map(t => {
        const b = t.trim().split('/');
        return b.length === 2 ? `${b[0].padStart(2, '0')}/${b[1].padStart(2, '0')}` : "";
    });

    const ddmm = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
    const isCutiDay = senaraiCutiBersih.includes(ddmm);
    const hbhDays = await getVal(STORAGE_KEYS.HBH_HARI, []);
    const isHbhDay = !isCutiDay && Array.isArray(hbhDays) && hbhDays.includes(dayOfWeek);

    let kategoriValue = KATEGORI_BIASA;
    const namaAktivitiManual = await getVal(STORAGE_KEYS.NAMA_AKTIVITI, '');
    const namaAktivitiCutiManual = await getVal(STORAGE_KEYS.NAMA_AKTIVITI_CUTI, '');

    if (isCutiDay) {
        kategoriValue = KATEGORI_CUTI;
    } else if (isHbhDay) {
        kategoriValue = KATEGORI_HBH;
    }

    const namaAktiviti = isCutiDay ? namaAktivitiCutiManual : namaAktivitiManual;

    safeInput('#tactivity-title', namaAktiviti);
    safeInput('#tactivity-date_from_only', currentIso);
    safeInput('#tactivity-date_to_only', currentIso);
    safeInput('#tactivity-time_from_only', await getVal(STORAGE_KEYS.MASA_MULA));
    safeInput('#tactivity-time_to_only', await getVal(STORAGE_KEYS.MASA_TAMAT));
    safeInput('#tactivity-location', 'Pejabat');
    safeInput('#tactivity-activity', kategoriValue);
    safeInput('#tactivity-permission_type', '3');

    if (window.CKEDITOR && CKEDITOR.instances['tactivity-detail']) {
        CKEDITOR.instances['tactivity-detail'].setData("Melaksanakan tugas rasmi harian.");
    }

    await setVal(STORAGE_KEYS.PROSES_TARIKH, nextIso);

    setTimeout(() => {
        const btnSubmit = document.querySelector('button[type="submit"]');
        if (btnSubmit) {
            btnSubmit.click();
            setTimeout(() => {
                const btnConfirm = document.getElementById('submit');
                if (btnConfirm) btnConfirm.click();
            }, 1500);
        }
    }, 3000);
}

function startExtension() {
    if (window.location.pathname.includes('/aktiviti/tambah')) {
        initGUI().then(() => {
            getVal(STORAGE_KEYS.PROSES_TARIKH, "").then(val => {
                if (parseIsoDate(val)) setTimeout(proses, 2000);
            });
        });
    }
}

if (document.body) {
    startExtension();
} else {
    document.addEventListener('DOMContentLoaded', startExtension, { once: true });
}