/**
 * Kho lưu danh sách sa bàn (Sa bàn mẫu có sẵn + các sa bàn do thầy tạo lưu localStorage).
 * Đổi hoặc thêm sa bàn mới không cần sửa code.
 */
const STORAGE_KEY = 'xuong_steam_custom_fields_v1';

export function getCustomFields() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveCustomFields(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function saveCustomField(entry) {
  const list = getCustomFields();
  const id = entry.id || `custom-${Date.now()}`;
  const clean = {
    id,
    imageUrl: entry.imageUrl,
    meta: {
      ten: entry.meta.ten || 'Sa bàn mới',
      rong_mm: Number(entry.meta.rong_mm) || 2400,
      dai_mm: Number(entry.meta.dai_mm) || 1200,
      xuat_phat: {
        x_mm: Math.round(Number(entry.meta.xuat_phat?.x_mm) || 200),
        y_mm: Math.round(Number(entry.meta.xuat_phat?.y_mm) || 600),
        huong_do: Math.round(Number(entry.meta.xuat_phat?.huong_do) || 0),
      },
      diem: Array.isArray(entry.meta.diem) ? entry.meta.diem : [],
      vat_can: Array.isArray(entry.meta.vat_can) ? entry.meta.vat_can : [],
    },
  };
  const idx = list.findIndex((f) => f.id === id);
  if (idx >= 0) list[idx] = clean;
  else list.push(clean);
  const ok = saveCustomFields(list);
  return { ok, field: clean };
}

export function deleteCustomField(id) {
  const next = getCustomFields().filter((f) => f.id !== id);
  saveCustomFields(next);
  return next;
}

export function exportFieldJsonFile(meta) {
  const blob = new Blob([JSON.stringify(meta, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sa-ban.json';
  a.click();
  URL.revokeObjectURL(url);
}
