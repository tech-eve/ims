/* Loaded after index.html's inline application script to override the Stock Audit handlers. */
function isSerialTrackedPart(part) {
  if (!part) return false;
  const key = String(part.Part_No || '').trim().toUpperCase();
  return (data?.serialPartNos || []).some(code => String(code || '').trim().toUpperCase() === key);
}

function clearAuditSerialState() {
  auditSerialLookupRevision++;
  auditSerialPromptActive = false;
  Object.keys(auditSerialClaims).forEach(key => delete auditSerialClaims[key]);
  Object.keys(auditSerialsByPart).forEach(key => delete auditSerialsByPart[key]);
  Object.keys(auditSerialDetailsByPart).forEach(key => delete auditSerialDetailsByPart[key]);
  pendingAuditSerialLookups.clear();
}

function releaseAuditSerialClaims(partNo) {
  (auditSerialsByPart[partNo] || []).forEach(id => delete auditSerialClaims[id]);
  delete auditSerialsByPart[partNo];
  delete auditSerialDetailsByPart[partNo];
}

function addAuditPartToQueue(part, scanned, source, serialIds, serialEntry) {
  const code = String(part.Part_No).trim();
  auditCounts[code] = Number(auditCounts[code] || 0) + 1;
  if (serialIds && serialIds.length) {
    const ids = [...new Set(serialIds.map(x => String(x || '').trim().toUpperCase()).filter(Boolean))];
    ids.forEach(id => auditSerialClaims[id] = code);
    if (!auditSerialsByPart[code]) auditSerialsByPart[code] = [];
    auditSerialsByPart[code].push(...ids);
    if (!auditSerialDetailsByPart[code]) auditSerialDetailsByPart[code] = [];
    auditSerialDetailsByPart[code].push({
      Serial_No: String(serialEntry?.Serial_No || '').trim(),
      IMEI: String(serialEntry?.IMEI || '').trim()
    });
  }
  updateAuditPending();
  const count = Number(auditCounts[code]);
  const card = document.getElementById('auditScanResult');
  const status = document.getElementById('auditScanStatus');
  if (card) card.innerHTML = '<div class="text-sm font-semibold text-green-800">' + (serialIds?.length ? 'จับคู่ SN/IMEI ถูกต้อง · เพิ่มเข้าคิว 1 ชิ้น' : 'เพิ่มเข้าคิวแล้ว · 1 ชิ้น') + '</div><div class="mt-2 text-sm text-slate-600">รหัสที่ยิง: ' + esc(scanned) + '</div><div class="mt-1 text-2xl font-bold">Part_No: ' + esc(code) + '</div><div class="mt-1 text-lg">' + esc(part.Part_Name) + '</div>' + (serialIds?.length && part.Warehouse_Name ? '<div class="mt-1 text-sm text-slate-500">คลังที่จับคู่: ' + esc(part.Warehouse_Name) + ' (' + esc(part.Warehouse_Code) + ')</div>' : '') + '<div class="mt-3 rounded-lg bg-white p-3"><div class="text-xs text-slate-500">จำนวนที่นับสะสม</div><div class="text-2xl font-bold text-blue-700">' + count + ' ชิ้น</div></div><div class="mt-3 text-sm text-slate-600">รายการยังไม่ถูกบันทึกถาวรจนกด ยืนยันและบันทึกทั้งหมด</div>';
  if (status) status.textContent = serialIds?.length ? 'พบ SN/IMEI ถูกต้อง: ' + scanned + ' → ' + code + ' · ' + part.Part_Name + ' · คลัง ' + (part.Warehouse_Name || data?.warehouse?.Warehouse_Name || '') + ' · ยอดคิว ' + count + ' ชิ้น' : (source === 'entry' ? 'เพิ่ม ' + code + ' เข้าคิวแล้ว — จำนวนสะสม ' + count + ' ชิ้น' : 'สแกน ' + code + ' สำเร็จ — นับรวม ' + count + ' ชิ้น');
  flashScanToast(code, part.Part_Name, count, serialIds?.length ? 'SN/IMEI จับคู่ถูกต้อง' : (source === 'entry' ? 'เพิ่มเข้าคิวแล้ว' : 'สแกนสำเร็จ'));
  return true;
}

async function promptAuditSerialForPart(part, source = 'camera') {
  if (auditSerialPromptActive) return true;
  auditSerialPromptActive = true;
  const revision = auditSerialLookupRevision;
  const marker = 'PART:' + String(part.Part_No) + ':' + Date.now();
  pendingAuditSerialLookups.add(marker);
  updateAuditPending();
  try {
    const result = await Swal.fire({
      title: 'กรอก SN หรือ IMEI',
      html: '<div class="text-left text-sm mb-2">อะไหล่ <b>' + esc(part.Part_No) + ' · ' + esc(part.Part_Name) + '</b><br>กรอกอย่างน้อยหนึ่งค่า ระบบจะเพิ่ม 1 ชิ้นเข้าคิวเมื่อข้อมูลถูกต้อง</div><input id="auditModalSerial" class="swal2-input" type="text" autocomplete="off" placeholder="Serial No. / SN (ถ้ามี)"><input id="auditModalIMEI" class="swal2-input" type="text" inputmode="numeric" autocomplete="off" placeholder="IMEI (ถ้ามี)"><div class="text-left text-xs text-slate-500 px-3">สแกนด้วยปืนแบบคีย์บอร์ดหรือพิมพ์ลงช่อง · การบันทึก mapping และ Audit จะเกิดเมื่อกดยืนยันบันทึกคิวเท่านั้น</div>',
      showCancelButton: true,
      confirmButtonText: 'ตรวจและเพิ่มเข้าคิว',
      cancelButtonText: 'ยกเลิก',
      focusConfirm: false,
      didOpen: () => document.getElementById('auditModalSerial')?.focus(),
      preConfirm: () => {
        const Serial_No = String(document.getElementById('auditModalSerial')?.value || '').trim();
        const IMEI = String(document.getElementById('auditModalIMEI')?.value || '').trim();
        if (!Serial_No && !IMEI) { Swal.showValidationMessage('กรอก Serial No. หรือ IMEI อย่างน้อยหนึ่งค่า'); return false; }
        if (Serial_No && IMEI && Serial_No.toUpperCase() === IMEI.toUpperCase()) { Swal.showValidationMessage('SN และ IMEI ต้องเป็นคนละค่า'); return false; }
        return { Serial_No, IMEI };
      }
    });
    if (!result.isConfirmed || revision !== auditSerialLookupRevision) return true;
    const canonical = { Serial_No: result.value.Serial_No, IMEI: result.value.IMEI };
    const ids = new Set([canonical.Serial_No, canonical.IMEI].filter(Boolean).map(x => x.trim().toUpperCase()));
    for (const id of [...ids]) {
      const found = await call('lookupPartSerial', id);
      if (revision !== auditSerialLookupRevision) return true;
      if (found?.Part_No && String(found.Part_No).trim().toUpperCase() !== String(part.Part_No).trim().toUpperCase()) {
        throw new Error('SN/IMEI ' + id + ' ผูกกับ Part ' + found.Part_No + ' อยู่แล้วในคลังนี้ จึงใช้กับ ' + part.Part_No + ' ไม่ได้');
      }
      if (found?.found) {
        canonical.Serial_No = canonical.Serial_No || String(found.Serial_No || '').trim();
        canonical.IMEI = canonical.IMEI || String(found.IMEI || '').trim();
        (found.identifiers || []).forEach(value => { const key = String(value || '').trim().toUpperCase(); if (key) ids.add(key); });
      } else if (found?.elsewhere) {
        const detail = (found.warehouses || []).map(w => (w.Warehouse_Name || w.Warehouse_Code) + ' — ' + (w.Part_No || '') + (w.Part_Name ? ' ' + w.Part_Name : '')).join('<br>');
        const confirm = await Swal.fire({ icon: 'warning', title: 'พบ SN/IMEI ในคลังอื่น', html: esc(id) + '<br>' + detail + '<br><br>SN/IMEI แยก mapping ตามคลัง หากต้องการใช้รหัสเดียวกันในคลังนี้ ให้ยืนยันต่อ', showCancelButton: true, confirmButtonText: 'ใช้ในคลังนี้ต่อ', cancelButtonText: 'ยกเลิก' });
        if (!confirm.isConfirmed) return true;
      }
    }
    if (revision !== auditSerialLookupRevision) return true;
    const claims = [...ids];
    if (claims.some(id => auditSerialClaims[id])) { await Swal.fire('SN/IMEI นี้อยู่ในคิวแล้ว', 'ไม่เพิ่มจำนวนซ้ำ กรุณาตรวจรายการรอยืนยัน', 'warning'); return true; }
    addAuditPartToQueue(part, canonical.Serial_No || canonical.IMEI, source, claims, canonical);
    return true;
  } catch (error) {
    if (revision === auditSerialLookupRevision) await Swal.fire({ icon: 'error', title: 'ตรวจ SN/IMEI ไม่ผ่าน', text: error.message || String(error) });
    return true;
  } finally {
    pendingAuditSerialLookups.delete(marker);
    auditSerialPromptActive = false;
    updateAuditPending();
  }
}

function recordAuditPartCode(raw, source = 'camera') {
  const scanned = String(raw ?? '').trim();
  if (!scanned) return false;
  if (auditSerialPromptActive) return true;
  const part = data.parts.find(p => String(p.Part_No).trim().toUpperCase() === scanned.toUpperCase());
  if (part) {
    if (isSerialTrackedPart(part)) { void promptAuditSerialForPart(part, source); return true; }
    return addAuditPartToQueue(part, scanned, source, null);
  }
  return resolveAuditSerialIdentifier(scanned, source);
}

function resolveAuditSerialIdentifier(scanned, source) {
  const key = String(scanned || '').trim().toUpperCase();
  if (!key) return false;
  if (pendingAuditSerialLookups.has(key)) return true;
  pendingAuditSerialLookups.add(key);
  updateAuditPending();
  const revision = auditSerialLookupRevision;
  const status = document.getElementById('auditScanStatus'), card = document.getElementById('auditScanResult');
  if (status) status.textContent = 'กำลังตรวจสอบ SN/IMEI กับรายการของคลังนี้…';
  if (card) card.innerHTML = '<div class="text-sm text-blue-800">กำลังตรวจสอบ SN/IMEI</div><div class="mt-2 text-xl font-bold">' + esc(scanned) + '</div>';
  const task = auditSerialLookupQueue.catch(() => {}).then(async () => {
    if (revision !== auditSerialLookupRevision) return;
    const found = await call('lookupPartSerial', scanned);
    if (revision !== auditSerialLookupRevision) return;
    if (found?.elsewhere) { showSerialWarehouseNotice(scanned, found.warehouses || []); return; }
    if (!found || !found.found) { showUnknownAuditIdentifier(scanned); return; }
    const identifiers = (found.identifiers || [found.Serial_No, found.IMEI]).map(x => String(x || '').trim().toUpperCase()).filter(Boolean);
    const part = { Part_No: found.Part_No, Part_Name: found.Part_Name, Warehouse_Code: found.Warehouse_Code, Warehouse_Name: found.Warehouse_Name };
    if (identifiers.some(id => auditSerialClaims[id])) { flashDuplicateSerialToast(part, scanned, Number(auditCounts[part.Part_No] || 0)); return; }
    addAuditPartToQueue(part, scanned, source, identifiers, { Serial_No: found.Serial_No || '', IMEI: found.IMEI || '' });
  }).catch(error => { if (revision === auditSerialLookupRevision) { if (status) status.textContent = 'ตรวจ SN/IMEI ไม่สำเร็จ กรุณาลองอีกครั้ง'; alertErr(error); } }).finally(() => { pendingAuditSerialLookups.delete(key); updateAuditPending(); });
  auditSerialLookupQueue = task;
  return true;
}

function pendingAuditItems() {
  return Object.keys(auditCounts).map(code => ({ part: data.parts.find(p => String(p.Part_No) === code), count: Number(auditCounts[code] || 0) })).filter(x => x.part);
}

function updateAuditPending() {
  const list = document.getElementById('auditPendingList');
  if (!list) return;
  const items = pendingAuditItems(), total = items.reduce((sum, x) => sum + x.count, 0);
  const partCount = document.getElementById('auditQueuePartCount'), pieceCount = document.getElementById('auditQueuePieceCount'), button = document.getElementById('auditConfirmBtn');
  if (partCount) partCount.textContent = String(items.length);
  if (pieceCount) pieceCount.textContent = String(total);
  if (button) { button.disabled = !items.length || pendingAuditSerialLookups.size > 0; button.textContent = pendingAuditSerialLookups.size ? 'กำลังตรวจ SN/IMEI…' : 'ยืนยันและบันทึกทั้งหมด (' + items.length + ' Part / ' + total + ' ชิ้น)'; }
  const scannerPending = document.getElementById('scannerPending');
  if (scannerPending) scannerPending.innerHTML = items.length ? '<div class="font-bold mb-1">คิวรอยืนยัน: ' + items.length + ' Part · ' + total + ' ชิ้น</div>' + items.slice(-5).reverse().map(x => '<div class="truncate">' + esc(x.part.Part_No) + ' · ' + esc(x.part.Part_Name) + ' × ' + x.count + '</div>').join('') : 'คิวยังว่าง — เริ่มสแกนสินค้าได้เลย';
  list.innerHTML = items.length ? items.map(x => {
    const serialCount = (auditSerialDetailsByPart[x.part.Part_No] || []).length, tracked = isSerialTrackedPart(x.part);
    return '<div class="audit-pending-row"><span><b>' + esc(x.part.Part_No) + '</b> · ' + esc(x.part.Part_Name) + '<small>นับแล้ว ' + x.count + ' ชิ้น' + (tracked || serialCount ? ' · SN/IMEI ' + serialCount + '/' + x.count + ' เครื่อง' : '') + '</small></span><div class="audit-pending-actions"><button type="button" class="btn muted audit-pending-add" data-pending-add="' + esc(x.part.Part_No) + '">+1</button><button type="button" class="btn muted audit-pending-edit" data-pending-edit="' + esc(x.part.Part_No) + '">แก้จำนวน</button><button type="button" class="btn danger audit-remove-btn" data-remove-audit="' + esc(x.part.Part_No) + '">ลบ</button></div></div>';
  }).join('') : '<p class="text-slate-500 py-3">ยังไม่มีรายการ — สแกนบาร์โค้ด/QR เพื่อเพิ่ม Part เข้าคิว</p>';
  list.querySelectorAll('[data-pending-edit]').forEach(button => button.addEventListener('click', async () => {
    const code = button.dataset.pendingEdit, part = data.parts.find(p => String(p.Part_No) === code);
    if (isSerialTrackedPart(part)) { await Swal.fire('Part นี้ต้องเก็บ SN/IMEI', 'ไม่สามารถแก้จำนวนตรง ๆ ได้ ให้ลบ Part ออกจากคิวและสแกนแต่ละเครื่องพร้อมกรอก SN/IMEI', 'warning'); return; }
    const result = await Swal.fire({ title: 'แก้จำนวน ' + code, input: 'number', inputValue: Number(auditCounts[code] || 0), inputAttributes: { min: '0', step: '1', inputmode: 'numeric' }, showCancelButton: true, confirmButtonText: 'บันทึกจำนวน', cancelButtonText: 'ยกเลิก' });
    if (!result.isConfirmed) return;
    const count = Number(result.value);
    if (!Number.isInteger(count) || count < 0) { await Swal.fire('จำนวนไม่ถูกต้อง', 'กรอกจำนวนเต็มตั้งแต่ 0 ขึ้นไป', 'warning'); return; }
    auditCounts[code] = count; updateAuditPending();
  }));
  list.querySelectorAll('[data-pending-add]').forEach(button => button.addEventListener('click', () => recordAuditPartCode(button.dataset.pendingAdd, 'entry')));
  list.querySelectorAll('[data-remove-audit]').forEach(button => button.addEventListener('click', () => { const code = button.dataset.removeAudit; delete auditCounts[code]; releaseAuditSerialClaims(code); updateAuditPending(); }));
}

async function submitAuditBatch() {
  if (pendingAuditSerialLookups.size) { await Swal.fire('กำลังตรวจ SN/IMEI', 'รอให้การตรวจรหัสที่กำลังดำเนินการเสร็จก่อนยืนยัน', 'info'); return; }
  const queue = pendingAuditItems();
  const items = queue.map(x => ({ Part_No: x.part.Part_No, Actual_Count: x.count, Serials: auditSerialDetailsByPart[x.part.Part_No] || [] }));
  if (!items.length) { await Swal.fire('ยังไม่มีรายการ', 'สแกน QR อย่างน้อยหนึ่งรายการก่อนยืนยัน', 'info'); return; }
  for (const item of items) {
    const part = data.parts.find(p => String(p.Part_No) === item.Part_No);
    if (isSerialTrackedPart(part) && item.Serials.length !== item.Actual_Count) { await Swal.fire('SN/IMEI ยังไม่ครบ', item.Part_No + ': ต้องมี SN/IMEI ' + item.Actual_Count + ' เครื่อง แต่มี ' + item.Serials.length + ' เครื่อง', 'warning'); return; }
  }
  if (scannerStarted) await stopScan();
  const total = items.reduce((sum, x) => sum + x.Actual_Count, 0), serialTotal = items.reduce((sum, x) => sum + x.Serials.length, 0);
  const preview = items.slice(0, 12).map(x => esc(x.Part_No) + ' — ' + x.Actual_Count + ' ชิ้น' + (x.Serials.length ? ' · SN/IMEI ' + x.Serials.length + ' เครื่อง' : '')).join('<br>') + (items.length > 12 ? '<br>และอีก ' + (items.length - 12) + ' Part' : '');
  const review = await Swal.fire({ title: 'ยืนยันบันทึก Stock Audit?', html: '<div class="grid grid-cols-2 gap-3 mb-4"><div class="rounded-xl bg-blue-50 p-3 text-center"><div class="text-xs text-slate-600">รหัส Part ไม่ซ้ำ</div><div class="text-2xl font-bold">' + items.length + ' Part</div></div><div class="rounded-xl bg-blue-50 p-3 text-center"><div class="text-xs text-slate-600">ยอดชิ้นรวมที่จะบันทึก</div><div class="text-2xl font-bold text-blue-700">' + total + ' ชิ้น</div></div></div><div class="text-left">จะบันทึกสรุปลง <b>Stock-Audit</b> และรายละเอียด serial ลง <b>Audit_Logs</b> ของคลัง ' + esc(data?.warehouse?.Warehouse_Name || '') + '</div><div class="text-left max-h-48 overflow-auto mt-3">' + preview + '</div><div class="text-left text-xs text-slate-500 mt-2">SN/IMEI ที่กรอกใหม่จะเพิ่ม/อัปเดต mapping ของคลังนี้เมื่อบันทึกสำเร็จ (' + serialTotal + ' เครื่อง)</div>', icon: 'question', showCancelButton: true, confirmButtonText: 'ยืนยันและบันทึก', cancelButtonText: 'กลับไปตรวจ' });
  if (!review.isConfirmed) return;
  try {
    const result = await call('saveAuditBatch', items);
    clearAuditSerialState(); Object.keys(auditCounts).forEach(key => delete auditCounts[key]);
    await refresh(); audit();
    const entries = result.entries || [], matches = entries.filter(x => x.Status === 'MATCH').length, variances = entries.length - matches;
    await Swal.fire({ icon: variances ? 'warning' : 'success', title: 'บันทึก Stock Audit แล้ว', text: 'บันทึก ' + result.saved + ' Part (' + total + ' ชิ้น) · SN/IMEI ' + (result.serialsRecorded || 0) + ' เครื่อง ลง Audit_Logs ของคลังนี้ · ตรง ' + matches + ' · ผลต่าง ' + variances, confirmButtonText: 'เรียบร้อย' });
  } catch (error) { alertErr(error); }
}
