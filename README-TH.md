# คู่มือ IMS: Vercel Frontend + Google Apps Script Backend

รุ่นนี้ใช้ **Vercel สำหรับหน้าเว็บ** และ **Google Apps Script สำหรับ API กับการอ่าน/เขียน Google Sheet** จึงไม่ต้องสร้าง Google Cloud Service Account, JSON Key, Workload Identity Pool หรือ OIDC Provider

```text
เบราว์เซอร์ → หน้าเว็บบน Vercel → Vercel API proxy → Apps Script Web App → Google Sheet
```

Vercel API proxy ทำให้เบราว์เซอร์เรียก API ในโดเมนเดียวกับหน้าเว็บ แล้วส่งคำขอต่อไป Apps Script จากฝั่งเซิร์ฟเวอร์ จึงหลีกเลี่ยงปัญหา CORS จากการเรียกข้ามโดเมนโดยตรง

ดูรายละเอียดรูปแบบ JSON response, การแปลง error เป็น HTTP status และเหตุผลที่ไม่ต้องเปิด CORS เพิ่มได้ที่ [รายงานตรวจ CORS และ Error handling](API-RESPONSE-CORS-REVIEW-TH.md)

## สิ่งที่ต้องใช้

- Google Account ที่สร้าง Google Sheet และ Google Apps Script ได้
- GitHub Account
- Vercel Account ที่เชื่อม GitHub
- โฟลเดอร์ `vercel-app` และไฟล์ `Code.gs` จากโปรเจกต์นี้

ไม่ต้องทำสิ่งต่อไปนี้: สร้าง Google Cloud Project, เปิด Google Sheets API, สร้าง Service Account, ดาวน์โหลด JSON Key หรือสร้าง Workload Identity Pool/OIDC Provider

## ส่วนที่ 1 — สร้าง Google Sheet

1. เปิด [Google Sheets](https://sheets.google.com) แล้วสร้างสเปรดชีตใหม่
2. ตั้งชื่อ เช่น `IMS Spare Parts Database`
3. ยังไม่ต้องสร้างแท็บเอง ระบบ Setup จะสร้าง `Users`, `Warehouses` และแท็บของทุกคลังที่ลงทะเบียน รวม `Part_Serials` สำหรับจับคู่ SN/IMEI โดยประวัติ Stock Audit ใหม่จะบันทึกใน `Stock-Audit`

## ส่วนที่ 2 — สร้าง Apps Script Backend

1. เปิด Google Sheet ที่สร้างไว้
2. ไปที่ **Extensions → Apps Script**
3. ใน Apps Script editor เลือกไฟล์ `Code.gs` ที่มีอยู่ ลบโค้ดตัวอย่างเดิม แล้ววางเนื้อหาทั้งหมดจากไฟล์ `apps-script/Code.gs` ที่อยู่ในชุด Vercel นี้ (หรือใช้ไฟล์ `Code.gs` ฉบับปรับปรุงในโฟลเดอร์หลักของโปรเจกต์)
4. กด **Save** (ไอคอนดิสก์) และตั้งชื่อโปรเจกต์ เช่น `IMS Backend`
5. ตรวจว่าไฟล์มี `doPost(e)` อยู่ท้ายไฟล์ และมีฟังก์ชัน `updatePart(...)`

สคริปต์นี้ผูกกับ Google Sheet โดยตรง ใช้ `SpreadsheetApp.getActiveSpreadsheet()` จึงไม่ต้องกรอก Spreadsheet ID หรือสร้าง OAuth credentials เอง

## ส่วนที่ 3 — ตั้ง Setup Key ใน Apps Script

Setup Key ใช้ป้องกันไม่ให้บุคคลทั่วไปสั่งสร้างแท็บ/บัญชีเริ่มต้นซ้ำได้

1. ใน Apps Script editor คลิก **Project Settings** (ไอคอนรูปเฟืองด้านซ้าย)
2. เลื่อนหา **Script Properties**
3. คลิก **Add script property**
4. ใส่ **Property:** `IMS_SETUP_KEY`
5. ใส่ **Value:** สร้างข้อความยาวและเดายาก เช่นใช้ Password Manager สร้างค่าใหม่
6. คลิก **Save script properties**
7. เก็บค่านี้ไว้ชั่วคราวเพื่อกรอกในหน้า `/setup.html` ของ Vercel

ค่านี้อยู่ใน Script Properties ฝั่ง Google Apps Script ไม่อยู่ในหน้าเว็บถาวร และห้าม Commit ลง GitHub

## ส่วนที่ 4 — Deploy Apps Script เป็น Web App

1. ที่ Apps Script editor คลิก **Deploy → New deployment**
2. คลิกไอคอนรูปเฟืองข้าง **Select type** แล้วเลือก **Web app**
3. ใส่ Description เช่น `IMS API v1`
4. ตั้ง **Execute as** เป็น **Me** (บัญชีเจ้าของสคริปต์) เพื่อให้ API อ่าน/เขียนชีตด้วยสิทธิ์ของเจ้าของ
5. ตั้ง **Who has access** เป็น **Anyone** เพื่อให้ Vercel Function เรียก API ได้โดยไม่ต้องมี Google sign-in ของผู้ใช้แต่ละคน
6. คลิก **Deploy**
7. Google อาจแสดงหน้าขอสิทธิ์ ให้ตรวจชื่อสคริปต์และบัญชี แล้วอนุญาตสิทธิ์ Spreadsheet ที่สคริปต์ต้องใช้
8. คัดลอก **Web app URL** ที่ลงท้ายด้วย `/exec` ตัวอย่าง:

   ```text
   https://script.google.com/macros/s/AKfycb...ตัวระบุการDeploy.../exec
   ```

9. เก็บ URL นี้ไว้เป็น `APPS_SCRIPT_URL`

**สำคัญ:** เลือก Anyone หมายถึง URL ของ API เปิดให้เข้าถึงจากอินเทอร์เน็ตได้ แต่คำสั่งข้อมูลต้องผ่าน Session token และคำสั่ง setup ต้องผ่าน Setup Key โค้ดที่ให้มามีการตรวจสิทธิ์ Admin/Staff ฝั่ง Apps Script แล้ว อย่าเผยแพร่ Setup Key และเปลี่ยนรหัสผ่านตัวอย่างทันทีหลังเริ่มระบบ

ถ้า Google Workspace ขององค์กรไม่มีตัวเลือก Anyone หรือมีข้อความว่าไม่อนุญาตให้เข้าถึงแบบสาธารณะ ให้สอบถามผู้ดูแล Workspace การตั้งเป็น “Anyone with Google account” อาจไม่ทำงานกับ Vercel proxy ที่ไม่ได้เข้าสู่ระบบ Google

## ส่วนที่ 5 — ตั้งค่า Vercel Frontend

1. ใช้ GitHub Desktop สร้าง repository จากโฟลเดอร์ `vercel-app` และตั้งเป็น **Private**
2. ตรวจว่าใน repository มี `index.html`, โฟลเดอร์ `api/ims.js`, `package.json` และ `setup.html`
3. อย่า Commit `.env` ที่มีค่าจริง หากมีไฟล์ `.env` ในเครื่อง ให้ตรวจว่า `.gitignore` กันไว้
4. ใน Vercel คลิก **Add New → Project** แล้ว Import repository
5. ถ้า repository root คือโฟลเดอร์ `vercel-app` ให้ใช้ Root Directory `./`
6. เลือก Framework preset **Other** หากถาม แล้วปล่อย Build Command/Output Directory ว่าง
7. ก่อน Deploy ให้เพิ่ม Environment Variable:

   - **Name:** `APPS_SCRIPT_URL`
   - **Value:** วาง Web app URL ที่คัดลอกไว้จากขั้นที่ 4 ให้ครบและลงท้าย `/exec`

8. เลือก Environment อย่างน้อย **Production**
9. กด Deploy และรอจนเสร็จ

Vercel proxy ตรวจรูปแบบ URL ให้เป็น Apps Script Web App URL และส่งเฉพาะรายการ API ที่กำหนดไว้ไปยัง Backend

## ส่วนที่ 6 — สร้างแท็บชีตครั้งแรก

1. เปิด URL ของ Vercel เช่น `https://ims-example.vercel.app`
2. เติม `/setup.html` ต่อท้าย URL
3. กรอก Setup Key ที่ตั้งไว้ใน Script Properties (`IMS_SETUP_KEY`)
4. กดปุ่มสร้างชีตและรอข้อความสำเร็จ
5. กลับไป Google Sheet ตรวจว่ามีแท็บ `Users`, `Warehouses`, `Parts_Inventory`, `Parts_Price`, `Transactions`, `Audit_Logs`, `Stock-Audit`; ใน `Warehouses` จะมีแถวเริ่มต้น `MAIN / คลังหลัก / TRUE`; Setup จะสร้างแท็บ `Part_Serials` ให้ทุกคลังที่ลงทะเบียน และคัดลอกประวัติเก่าจาก `Audit_Logs` ไป `Stock-Audit` โดยไม่ซ้ำตาม Audit_ID
6. เข้า URL หน้าแรกของ Vercel แล้วล็อกอินด้วย `admin` / `1234`
7. เปลี่ยนรหัสเริ่มต้นก่อนใช้งานจริง โดยแก้ Password ของบัญชีในแท็บ Users แล้วล็อกอินด้วยรหัสใหม่หนึ่งครั้ง
8. เมื่อตรวจระบบเรียบร้อย ให้ลบ `setup.html` ออกจาก repository แล้ว Commit/Push เวอร์ชันใหม่

อย่าเปิดเผย Setup Key ให้ผู้ใช้ทั่วไป แม้ลบหน้า Setup แล้ว Endpoint ก็ยังมี แต่การสร้างชีตจะต้องส่ง key ถูกต้อง

## ระบบหลายคลังสินค้า

ระบบใช้ **Google Spreadsheet ไฟล์เดิมหนึ่งไฟล์ แต่แยกเป็นแท็บ (sheet tabs) คนละชุดต่อคลัง** ไม่ได้สร้าง Google Spreadsheet คนละไฟล์ ข้อมูลเดิมในแท็บชื่อมาตรฐานจะถือเป็นคลังหลัก `MAIN` เพื่อรักษาข้อมูลเดิมไว้

หลัง Login ครั้งแรก ระบบแสดงหน้าต่างให้เลือกคลังก่อนเปิด Dashboard ทุกการดู/เพิ่ม/แก้/ลบอะไหล่, ราคา, รับเข้า/เบิก, Stock Audit, Dashboard, ประวัติ และ Export จะใช้เฉพาะคลังที่เลือกใน session นั้น ปุ่ม **เปลี่ยนคลัง** อยู่แถบบน หากมี Scan Queue ที่ยังไม่บันทึก ระบบเตือนก่อนทิ้งคิวและเปลี่ยนคลัง

Admin เพิ่มคลังใหม่จาก **Dashboard → Manage warehouses → เพิ่มคลัง**:

1. กรอก Warehouse code ภาษาอังกฤษตัวพิมพ์ใหญ่ 2–12 ตัว ใช้ `A-Z`, `0-9` หรือ `_` เช่น `BKK`; ห้ามใช้ `MAIN`
2. กรอกชื่อที่ต้องการให้ผู้ใช้เห็น เช่น `คลังกรุงเทพ` แล้วกดสร้าง
3. ระบบสร้างแท็บ 5 รายการให้ เช่นคลัง `BKK` จะได้แท็บ `WH_BKK_Parts_Inventory`, `WH_BKK_Parts_Price`, `WH_BKK_Part_Serials`, `WH_BKK_Transactions`, `WH_BKK_Audit_Logs` และ `WH_BKK_Stock-Audit`
4. ระบบเพิ่มคลังลงทะเบียนในแท็บกลาง `Warehouses` และแสดงในหน้าต่างเลือกคลัง
5. ชุดข้อมูลคลังใหม่เริ่มว่าง Admin ต้องเพิ่มรายการอะไหล่และราคาในคลังนั้นเอง ข้อมูลจาก `MAIN` จะไม่ถูกคัดลอกหรือรวมอัตโนมัติ

ผู้ใช้เลือกได้เฉพาะคลังที่ผูกกับบัญชีในคอลัมน์ `Warehouse_Code` ของแท็บ `Users` และคลังนั้นต้อง `Is_Active = TRUE`; ฝั่ง Apps Script ตรวจสิทธิ์ทุกครั้ง จึงไม่สามารถสลับคลังอื่นด้วยการเรียก API โดยตรงได้ บัญชี `Admin` ที่กำหนด `Warehouse_Code = ALL` จึงจะทำงานได้ทุกคลัง; บัญชี Staff และ Admin ที่ระบุรหัสคลังจะทำงานได้เฉพาะคลังนั้น ส่วนการสร้างคลังทำได้เฉพาะ Admin; หากต้องการปิดคลังชั่วคราว ให้ Admin ตั้ง `Is_Active` เป็น `FALSE` ในแท็บ `Warehouses` (ข้อมูลไม่ถูกลบ)

เมื่อระบบอ่าน `Parts_Inventory` หากพบ `Part_No` ซ้ำ (เทียบโดยตัดช่องว่างหัวท้ายและไม่สนตัวพิมพ์เล็ก/ใหญ่) ระบบจะรวม `Current_Stock` ของรหัสนั้นไว้ในแถวแรกและลบแถวซ้ำในคลังนั้นจริง โดยเก็บชื่อ รุ่น ราคา Bin และคอลัมน์อื่นจากแถวแรกไว้ การรวมเกิดขึ้นเมื่อโหลดข้อมูลหรือใช้งานฟังก์ชันที่อ่าน/แก้สต็อก หาก `Current_Stock` ของแถวซ้ำมีค่าที่ไม่ใช่ตัวเลข ระบบจะหยุดการรวมรหัสนั้นและแจ้งข้อผิดพลาดแทนการเดายอด; ไม่มีการเปลี่ยนแท็บ `Parts_Price` หรือประวัติ Audit/Transaction

## รายงาน Compare Stock และ Export Excel / CSV

1. Login แล้วเลือกคลังที่ต้องการ จากเมนู **Compare Stock** ระบบจะดึง Inventory และประวัติ `Stock-Audit` ของคลังที่เลือกเท่านั้น โดย Apps Script ตรวจสิทธิ์คลังซ้ำทุกครั้ง
2. รายงานใช้ผลนับล่าสุดของแต่ละ Part code แล้วคำนวณ `Diff = Actual_Count − System_Stock` ที่บันทึกไว้ ณ เวลาตรวจนับ พร้อมแสดง `Current Stock` ปัจจุบันแยกต่างหากเพื่อให้เห็นการเปลี่ยนแปลงหลัง Audit
3. ความหมายสถานะ: **เกิน** = นับจริงมากกว่ายอดระบบ; **ขาด** = นับจริงมากกว่าศูนย์แต่น้อยกว่ายอดระบบ; **ไม่พบในการนับ** = มีผลนับล่าสุดเป็น 0 ขณะที่ยอดระบบ ณ เวลานับมากกว่า 0; **ตรงกัน** = ยอดนับเท่ากับยอดระบบ; **ยังไม่ตรวจนับ** = ไม่มีประวัติ Stock-Audit ของ Part นั้น จึงยังสรุปว่าขาดไม่ได้; **ไม่มีใน Inventory** = มีประวัติ Audit แต่ไม่พบ Part code ใน Inventory ปัจจุบัน
4. ใช้ช่องค้นหาหรือตัวกรองสถานะเพื่อค้นหาบนหน้าจอ; กด **Export Excel (.xlsx)** เพื่อดาวน์โหลดไฟล์ที่มีชีต `สรุป` และ `รายละเอียด` หรือกด **Export CSV (.csv)** เพื่อดาวน์โหลดรายการรายละเอียดทั้งหมดในไฟล์เดียว ทั้งสองแบบรวมทุกรายการ ไม่เปลี่ยนตามตัวกรองบนหน้าจอ ไฟล์ CSV ใส่ UTF-8 BOM เพื่อช่วยให้ Excel อ่านภาษาไทยได้ถูกต้อง ส่วนการดาวน์โหลด Excel ครั้งแรกต้องเชื่อมอินเทอร์เน็ตเพื่อโหลด SheetJS จาก CDN
5. หากแก้โค้ด Apps Script ให้คัดลอก `apps-script/Code.gs` ไป Apps Script แล้ว Deploy เป็น New version; จากนั้น Push ไฟล์จาก `vercel-app` ขึ้น GitHub เพื่อให้ Vercel Deploy รุ่นใหม่ หากรุ่นนั้นเปลี่ยน schema เช่นเพิ่มคอลัมน์ Audit_Logs ให้รัน `/setup.html` หนึ่งครั้งเพื่อ migrate header; หากแก้เฉพาะฟังก์ชัน Compare โดยไม่เปลี่ยน schema ไม่ต้องรัน Setup

## นำเข้า Excel ใน Stock Audit และ Parts Inventory

การนำเข้าทั้งสองเมนูจะอ่าน **Worksheet แรก** ของไฟล์ `.xlsx`, `.xls` หรือ `.csv` (ขนาดไม่เกิน 10 MB) และใช้หัวคอลัมน์ในแถวแรกที่ตรวจพบใน 20 แถวแรก ดาวน์โหลด Template จากหน้าเมนูเพื่อใช้รูปแบบมาตรฐาน; การอ่าน Excel ครั้งแรกต้องเชื่อมอินเทอร์เน็ตเพื่อโหลด SheetJS จาก CDN

### Stock Audit — นำเข้าคิวรอยืนยัน

1. เลือกคลังที่ต้องการก่อน แล้วเปิด **Stock Audit → นำเข้า Excel เข้าคิว**; ไฟล์ต้องมี `Part_No` และรองรับ `Actual_Count` (ชื่อหัวคอลัมน์ยอมรับตัวพิมพ์เล็ก/ใหญ่ ช่องว่าง และ `_` ที่ต่างกัน รวมถึงชื่อแทน `Part_Code`, `Counted`, `Quantity`)
2. หากไม่มีคอลัมน์จำนวน ระบบนับหนึ่งชิ้นต่อแถว; หากมี `Actual_Count` ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป Part_No ที่ซ้ำกันในไฟล์จะถูกรวมยอด และทุก Part ต้องพบอยู่ใน Inventory ของคลังที่เลือก มิฉะนั้นจะปฏิเสธไฟล์ทั้งชุดพร้อมแจ้งแถว/รหัสที่มีปัญหา
3. ตรวจ Preview แล้วกด **เพิ่มเข้าคิวรอยืนยัน**; ยอดจากไฟล์จะ **บวกเพิ่ม** ใน Scan Queue ที่มีอยู่ ไม่เขียนลง `Stock-Audit` ณ ขั้นตอนนี้ พนักงานยังแก้จำนวน/ลบรายการในคิวได้
4. ตรวจยอดรวม แล้วกด **ยืนยันและบันทึกทั้งหมด** และยืนยันอีกครั้งในหน้าต่างทวนรายการ ระบบจึงส่งชุดข้อมูลไปบันทึกลง Stock-Audit ตามขั้นตอนเดิม จำกัดไม่เกิน 500 Part code ในคิวต่อครั้ง; แบ่งไฟล์หรือล้าง/บันทึกคิวก่อนหากเกิน

### Parts Inventory — เพิ่ม/อัปเดตด้วยไฟล์ล่าสุด (Admin เท่านั้น)

1. เข้าคลังที่ต้องการด้วยบัญชี Admin แล้วเปิด **Parts Inventory → Template Excel** เพื่อดาวน์โหลดตัวอย่างหัวคอลัมน์: `Part_No`, `Part_Name`, `Device_Model`, `Part_Type`, `Part_Condition`, `Unit_Cost`, `Currency`, `Current_Stock`, `Min_Stock`, `Bin_Location`
2. ต้องมี `Part_No`, `Part_Name` และ `Current_Stock`; `Current_Stock` และ `Min_Stock` ต้องเป็นจำนวนเต็มไม่ติดลบ ส่วน `Unit_Cost` เป็นตัวเลขไม่ติดลบ; `Part_Condition` (ถ้าระบุ) รับ `Good` หรือ `Defective` รหัสซ้ำในไฟล์จะถูกรวม **เฉพาะยอด Current_Stock** และเก็บรายละเอียดแถวแรก
3. กด **นำเข้า Excel** เพื่อตรวจ Preview ระบบแสดงจำนวน Part ใหม่/ที่จะอัปเดต และต้องกดยืนยันก่อนส่งข้อมูล การนำเข้าจะ upsert ในคลังที่เลือกโดยเทียบ Part_No (ไม่สนตัวพิมพ์เล็ก/ใหญ่และตัดช่องว่างหัวท้าย): ตั้ง Current_Stock ตามไฟล์และปรับเฉพาะช่องรายละเอียดที่มีค่าในไฟล์; ช่องรายละเอียดว่างจะคงค่าเดิมของ Part ที่มีอยู่
4. หากมี `Unit_Cost` ระบบจะอัปเดต/เพิ่มราคาใน `Parts_Price` โดยใช้ `Part_No` เชื่อมกับ `Part_Code`; ถ้ามี `Currency` จะใช้ตามไฟล์ หากไม่มีใช้สกุลเดิมหรือ `THB` สำหรับรหัสใหม่ การเปลี่ยนยอดจะสร้างประวัติธุรกรรมชนิด `IMPORT` เพื่อให้ตรวจย้อนหลังได้
5. การนำเข้าจะ **ไม่ลบ Part ที่ไม่มีในไฟล์** และไม่แตะข้อมูลคลังอื่น แถวที่ซ้ำใน Inventory เดิมจะถูกรวม Current_Stock ตามกติกาป้องกันข้อมูลซ้ำก่อนอัปเดต; จำกัด 1,000 แถวที่ส่งไป API และ 500 Part code ไม่ซ้ำต่อชุด ควรสำรอง Google Sheet และทดลองไฟล์สำเนาก่อนนำเข้า Inventory ล่าสุดจริง

### ผูกบัญชีผู้ใช้กับคลัง

> สำหรับขั้นตอน Admin แบบละเอียด รวมตัวอย่างการเพิ่ม/เปลี่ยนผู้ใช้ การใช้ `ALL` การอัปเดตระบบเดิม และ checklist ทดสอบสิทธิ์ อ่าน [คู่มือ Admin: จัดการสิทธิ์ผู้ใช้ตามคลัง](ADMIN-WAREHOUSE-ACCESS-GUIDE-TH.md)

1. หลังอัปเดตโค้ด ให้เปิด `/setup.html` และกด Setup เพื่อเพิ่มคอลัมน์ `Warehouse_Code` ในแท็บ `Users` โดยผู้ใช้เก่าที่ว่างจะถูกผูกกับ `MAIN` เพื่อรักษาการเข้าถึงข้อมูลเดิม ส่วนบัญชีชื่อ `admin` ที่มี Role เป็น Admin และยังไม่มีค่า จะถูกกำหนดเป็น `ALL`
2. ในหน้าเว็บเข้า **Dashboard → Manage users** รายชื่อจะแสดงคลังที่ผูกไว้; ใช้ **กำหนดคลัง** เพื่อเปลี่ยนคลังของบัญชีเดิม หรือ **เพิ่มผู้ใช้** แล้วเลือกคลังตั้งแต่ตอนสร้าง
3. Staff ผูกได้หนึ่งคลัง ส่วน Admin เลือกผูกคลังเดียวได้เช่นกัน; ตัวเลือก `ทุกคลัง (Admin only)` ใช้ได้เฉพาะผู้สร้างที่เป็น Admin แบบ `ALL` และให้สิทธิ์ข้ามคลัง
4. เมื่อเปลี่ยนคลังของผู้ใช้ การเรียกครั้งถัดไปจะตรวจ assignment ล่าสุดจากชีต Users และตัดสิทธิ์คลังเดิมทันที; ให้ผู้ใช้ออกจากระบบหรือโหลดหน้าใหม่เพื่อเลือกคลังที่ผูกใหม่
5. ห้ามลบหรือเปลี่ยน `Warehouse_Code` ของบัญชี Admin แบบ `ALL` เพียงบัญชีเดียวโดยไม่เตรียมบัญชี Admin แบบ `ALL` สำรอง เพราะอาจทำให้ไม่มีบัญชีสำหรับดูแลข้ามคลัง

## วิธีอัปเดต Apps Script หลังแก้โค้ด

การกด Save ใน editor อย่างเดียวไม่ทำให้ Web App deployment version เดิมอัปเดตเสมอไป:

1. แก้ `Code.gs` แล้วกด Save
2. คลิก **Deploy → Manage deployments**
3. คลิกไอคอนแก้ไข (ดินสอ) ของ Web App deployment ปัจจุบัน
4. ในช่อง Version เลือก **New version**
5. คลิก **Deploy**
6. โดยทั่วไป URL `/exec` ของ deployment เดิมยังใช้ได้ ให้นำไปทดสอบอีกครั้ง

ถ้าสร้าง deployment ใหม่จนได้ URL ใหม่ อย่าลืมเปลี่ยน `APPS_SCRIPT_URL` ใน Vercel และ Redeploy Vercel ด้วย

### อัปเดตระบบเดิมเป็นรุ่นหลายคลัง

1. วางโค้ด `apps-script/Code.gs` รุ่นใหม่ใน Apps Script แล้ว Deploy เป็น **New version** ตามขั้นตอนข้างบน
2. Push ไฟล์หน้าเว็บและ API รุ่นใหม่จาก `vercel-app` ขึ้น GitHub แล้วรอให้ Vercel Deploy สำเร็จ
3. ให้แน่ใจว่า `setup.html` อยู่ใน deployment ชั่วคราว แล้วเปิด `https://โดเมนของคุณ/setup.html` กรอก Setup Key และกดสร้างชีต **หนึ่งครั้ง**
4. ระบบจะเพิ่ม `Warehouses`, เพิ่ม `Users.Warehouse_Code` (ถ้ายังไม่มี) และลงทะเบียนแท็บเดิมเป็นคลัง `MAIN`; ผู้ใช้เดิมที่ยังไม่ระบุคลังจะถูกผูกกับ `MAIN` และบัญชี `admin` จะถูกกำหนด `ALL`; ตรวจว่าข้อมูลเดิมยังอยู่ในแท็บชื่อมาตรฐานและมีแถว `MAIN / คลังหลัก / TRUE`
5. ทดสอบ Login, เลือก `คลังหลัก`, บันทึก Stock Audit และ Export; จากนั้นนำ `setup.html` ออกจาก GitHub อีกครั้งและ Push เพื่อปิดหน้า setup

## ทดสอบการทำงาน

- หน้าแรก Vercel แสดงฟอร์มเข้าสู่ระบบ
- ล็อกอิน Admin ได้ และเห็นปุ่มจัดการอะไหล่/ผู้ใช้/คลังสินค้า
- หลัง Login เลือก `คลังหลัก (MAIN)` แล้วข้อมูลเดิมยังปรากฏ; Admin เพิ่มคลังทดลอง เช่น `BKK` แล้วตรวจแท็บ `WH_BKK_*` ทั้ง 5 ชื่อแยกจากแท็บเดิม
- เลือก `BKK` แล้วเพิ่ม Part/ราคา ทดสอบรับเข้า/เบิก/Stock Audit; ตรวจว่าบันทึกอยู่เฉพาะแท็บ `WH_BKK_*`; สลับกลับ `MAIN` แล้วตรวจว่า Dashboard, Inventory, Transaction และ Audit ของ MAIN ไม่เปลี่ยน
- สร้าง Staff ผูกกับ `BKK`; หลัง Login ต้องเห็น/เลือกได้เฉพาะ `BKK`, ลองเรียกสลับไป `MAIN` ต้องถูกปฏิเสธ และข้อมูล User management ต้องแสดง Warehouse_Code ที่กำหนด
- เพิ่มอะไหล่ทดลอง แล้วเห็นข้อมูลในแท็บ Parts_Inventory
- ทำรายการรับเข้า/เบิก แล้วเห็นข้อมูลใน Transactions
- ทดสอบ Stock Audit แล้วกดบันทึก ตรวจรายการใหม่ในชีต `Stock-Audit` ของคลังที่เลือก; กด **Export Stock-Audit** เพื่อดาวน์โหลด CSV โดยชื่อไฟล์มี Warehouse code เช่น `stock-audit-BKK.csv`
- ตรวจแท็บ `Parts_Price` ว่ามีรหัสอะไหล่และราคา โดย `Part_Code` เชื่อมกับ `Part_No` ใน `Parts_Inventory` แบบไม่สนตัวพิมพ์เล็ก/ใหญ่และตัดช่องว่างหัวท้าย; หน้า Parts Inventory ของ Admin แสดงสถานะ Price match หากไม่พบ ระบบจะไม่ใช้ราคาค้างจาก Inventory และให้แก้รหัส/ราคาในชีต `Parts_Price` ราคาที่ขาดหรือไม่ใช่ THB จะไม่รวมในยอด Stock value (THB)
- ลองล็อกอิน Staff แล้วตรวจว่า Unit cost ไม่แสดง
- บัญชี Staff เปิด Stock Audit บนมือถือได้: กด **เปิดกล้องสแกน** ครั้งเดียว กล้องจะค้างไว้ให้ไล่ยิงบาร์โค้ด/QR ต่อเนื่อง แต่ละรหัสที่พบในระบบเพิ่มจำนวน 1 ชิ้นและรวมรหัสซ้ำเป็นยอดเดียว มีแถบแจ้งเตือนสีเขียวด้านบนและคิวสรุปใต้ภาพกล้อง; หากยิง 100 Part จะรออยู่ในรายการ 100 Part (รหัสเดิมที่ยิงซ้ำจะเพิ่มจำนวนในแถวเดียว) เมื่อเสร็จให้กด **Close** ปิดกล้อง ตรวจ/ลบรายการผิด แล้วกด **ยืนยันและบันทึกทั้งหมด** ครั้งเดียว ระบบจึงบันทึกชุดเดียวลง `Stock-Audit`
- หน้า Stock Audit ไม่มีตารางรายการ Parts หรือปุ่ม Adjust Stock; เพิ่มเข้าคิวได้ 3 วิธี: กล้อง, ปืน Barcode แบบ USB/Bluetooth ที่ทำงานเป็นคีย์บอร์ด, หรือพิมพ์ Part code ในช่องแล้วกด Enter/ปุ่ม **เพิ่ม 1 ชิ้น** ปืนยิงต้องแตะโฟกัสช่องรหัสก่อนใช้งาน และตั้ง suffix เป็น Enter/CR โดยไม่ส่งข้อความ prefix เกินจากรหัสสินค้า; ช่องเดียวกันรองรับ `Part_No`, SN และ IMEI
- วิธีป้องกันรหัสผิด/นับซ้ำ: ระบบตัดช่องว่างหัวท้ายและเทียบ Part code โดยไม่สนตัวพิมพ์เล็ก/ใหญ่, Part_No ต้องมีใน Parts Inventory; หากไม่ตรง Part_No ระบบค้น SN/IMEI ใน `Part_Serials` ของคลังที่เลือกและแสดงชื่ออะไหล่เมื่อพบ; รหัสที่ไม่พบขึ้น X สีแดงและไม่เข้าคิว, หนึ่งครั้งที่กด Enter/เพิ่มจะนับหนึ่งชิ้นและล้างช่องหลังสำเร็จเพื่อกันกดซ้ำ; รหัสเดิมสแกนหรือส่ง Enter ใหม่จะเพิ่มจำนวนใน Part แถวเดิม หลังสแกนแล้วแก้จำนวน กด **+1** หรือลบได้จากคิวเท่านั้น ส่วนการปรับ `Current_Stock` ทำผ่านหน้า Parts Inventory สำหรับ Admin
- ก่อนยืนยัน Scan Queue แสดงยอด **จำนวน Part code ไม่ซ้ำ** และ **จำนวนชิ้นรวม** โดยคำนวณใหม่ทันทีหลังสแกน กด +1 แก้จำนวน หรือลบรายการ; เมื่อกดยืนยันจะมีหน้าต่างทวนยอดและรายการที่จะบันทึกอีกครั้งก่อนเขียนลง `Stock-Audit`
- ทดสอบนำเข้าไฟล์ Stock Audit ที่มี Part_No ซ้ำและ Actual_Count หลายแถว: ตรวจว่ายอดรวมเข้าคิว, ยอดบวกกับคิวเดิม, รหัสไม่มีใน Inventory/จำนวนติดลบ/ข้อมูลผิดรูปแบบถูกปฏิเสธทั้งไฟล์ และไม่มีแถวใหม่ใน Stock-Audit จนยืนยันคิว
- ทดสอบนำเข้า Inventory ด้วย Admin ในคลังทดลอง: ตรวจ Preview, ยกเลิกแล้วชีตไม่เปลี่ยน, ยืนยันแล้วเพิ่ม/อัปเดตเฉพาะคลังปัจจุบัน, Part_No ซ้ำรวม Current_Stock, Unit_Cost อัปเดต Parts_Price และมี Transactions ชนิด IMPORT; ตรวจว่า Part ที่ไม่อยู่ในไฟล์ยังคงอยู่ และ Staff เรียก API นำเข้าไม่ได้
- ลองตั้ง `Current_Stock` ของ Part ที่มีอยู่ให้เป็น `0` แล้วสแกน: ต้องเข้าคิวได้ตามปกติ เพราะระบบตรวจว่ามี Part code ใน Inventory ไม่ได้ปฏิเสธเพราะสต็อกเป็นศูนย์; สแกนรหัสที่ไม่มีใน Inventory ต้องเห็นเครื่องหมาย X สีแดงและข้อความ **ไม่พบรหัสพาร์ทนี้** และรายการนั้นไม่เข้าคิว
- Dashboard เปรียบเทียบยอด `System_Stock` กับ `Actual_Count` จากผลนับล่าสุดต่อ Part code (ไม่บวกประวัติหลายรอบซ้ำ) แสดงยอดระบบรวม ยอดนับจริง ผลต่างสุทธิ ผลต่างรวมแบบ absolute และจำนวน Part ที่ต้องตรวจสอบ; รายละเอียดแยกรหัสยังซ่อนอยู่จนกด **Detail**
- เมนู **Compare Stock** ต้องแสดงข้อมูลของคลังที่เลือกเท่านั้น; ทดสอบ Part ที่นับได้มากกว่ายอดระบบ (เกิน), นับได้น้อยกว่าแต่ไม่เป็นศูนย์ (ขาด), นับได้ศูนย์ทั้งที่ระบบมีของ (ไม่พบในการนับ), ยอดตรงกัน, ยังไม่มีประวัตินับ และมีประวัตินับแต่ไม่มี Part ใน Inventory; ตรวจ Diff = `Actual_Count - System_Stock` ณ เวลานับ และ Current Stock แยกจากยอด ณ เวลานับ
- กด **Export Excel (.xlsx)** แล้วตรวจว่าไฟล์เปิดได้ มีชีต `สรุป` และ `รายละเอียด` พร้อมคลัง/รหัสคลัง จำนวนแต่ละสถานะ และรายการทุก Part; กด **Export CSV (.csv)** แล้วตรวจจำนวนแถว/คอลัมน์และภาษาไทยใน Excel; เปลี่ยนตัวกรองบนหน้าแล้ว Export อีกครั้ง ไฟล์ทั้งสองแบบยังต้องรวมทุกรายการตามคำอธิบาย; ใช้ Staff หรือ Admin ที่ผูกคลังเดียวแล้วตรวจว่าไม่เห็นข้อมูลของคลังอื่น
- Admin เห็นปุ่ม **Data cleanup** บน Dashboard เลือกตรวจ/ลบประวัติ Stock-Audit, ประวัติธุรกรรม หรืออะไหล่จาก Inventory ได้ทีละรายการ ต้องยืนยันก่อนลบ; การลบ transaction history ไม่ได้ปรับย้อนยอดสต็อก ส่วนการลบ Part จะลบแถวที่เกี่ยวข้องใน `Parts_Price` ด้วย

## นับ Stock Audit ด้วย Serial Number (SN) หรือ IMEI

1. Admin เตรียมรายการในแท็บ `Part_Serials` ของคลังที่จะใช้งาน (คลัง `MAIN` ใช้แท็บ `Part_Serials`; คลังอื่นใช้ชื่อ `WH_<Warehouse_Code>_Part_Serials`) โดยมีหัวคอลัมน์ `Serial_No`, `IMEI`, `Part_No`, `Last_Updated` ห้ามแก้ชื่อ/ลำดับหัวคอลัมน์. ชื่อคลังที่แสดงเป็นภาษาไทยได้ เช่น `MI_แฟชั่น`; ส่วน Warehouse_Code ภายในแท็บต้องใช้ A–Z, 0–9 หรือ underscore เช่น `MI_FASHION`.
2. ในหน้า **Stock Audit** กด **Template SN/IMEI** เพื่อดาวน์โหลด Excel ที่มี `Serial_No`, `IMEI`, `Part_No`; ใส่หนึ่งแถวต่ออุปกรณ์หนึ่งเครื่อง ใส่ Serial_No, IMEI หรือทั้งคู่ได้ หากใส่ทั้งคู่ต้องเป็นหมายเลขของเครื่องเดียวกันและอยู่แถวเดียวกัน ส่วน Part_No ต้องมีอยู่ใน Inventory ของคลังนั้น.
3. เลือกคลังปลายทางให้ตรงก่อน (ตัวอย่างคลัง `MI_แฟชั่น`) เพราะ Template ไม่มีคอลัมน์ Warehouse_Code และระบบนำเข้าลง Part_Serials ของคลังที่เลือกเท่านั้น; Admin กด **นำเข้า SN/IMEI** เลือกไฟล์ Excel/CSV แล้วตรวจ Preview ก่อนยืนยัน ระบบเพิ่ม mapping ใหม่หรืออัปเดตแถวเดิมที่พบจาก SN/IMEI โดยไม่ลบรายการที่ไม่อยู่ในไฟล์; หาก identifier ซ้ำ/ชนกัน, SN กับ IMEI ชี้คนละแถว, หรือ Part_No ไม่มีใน Inventory ระบบปฏิเสธชุดนำเข้าทั้งหมด ไม่เขียนบางแถว จำกัด 1,000 แถวต่อครั้ง.
4. หลัง mapping ถูกเพิ่มแล้ว Staff หรือ Admin ที่มีสิทธิ์เข้าคลังนั้นสแกน SN/IMEI ใน Stock Audit ได้ ระบบจะแสดงสถานะ **จับคู่ถูกต้อง**, Part_No และชื่ออะไหล่ พร้อมเพิ่ม 1 ชิ้นเข้าคิว; ถ้าไม่พบจะแสดง X สีแดงและไม่เพิ่มเข้าคิว Admin ที่ผูก `ALL` หากสแกนในคลังปัจจุบันแล้วไม่พบ ระบบตรวจคลังอื่นและแจ้งชื่อคลังที่พบโดยไม่เพิ่มเข้าคิวผิดคลัง; Staff และ Admin ที่ผูกคลังเดียวจะไม่เห็นข้อมูลคลังอื่น และค้นได้เฉพาะคลังที่เลือก. การ lookup และนำเข้าถูกจำกัดตามคลังใน session และตรวจสิทธิ์ฝั่ง Apps Script.
5. ป้องกันนับอุปกรณ์เดียวซ้ำ: หาก SN และ IMEI อยู่แถวเดียวกัน การยิงเลขใดเลขหนึ่งจะจอง identifier ทั้งคู่ในคิว และเมื่อยิงอีกเลขของเครื่องเดียวกันจะไม่เพิ่มจำนวนซ้ำภายในชุด Audit นั้น หากต้องการยกเลิกเครื่องให้ลบ Part ออกจากคิว แล้วสแกนใหม่ได้; การกด +1 หรือแก้จำนวนในคิวยังคงทำได้ตามปกติ การยืนยันสำเร็จ, ล้างคิว หรือเปลี่ยนคลังจะล้างสถานะกันซ้ำ.
6. การอัปเดตโค้ดครั้งแรก: วาง `Code.gs` รุ่นใหม่/Deploy New version, Push `vercel-app/index.html` และ `vercel-app/api/ims.js` แล้วเปิด `/setup.html` ด้วย Setup Key หนึ่งครั้งเพื่อเพิ่มแท็บ `Part_Serials` ให้ทุกคลังที่ลงทะเบียน; จากนั้น Deploy หน้าเว็บรุ่นใหม่และลบหน้า Setup ตามขั้นตอนปกติ การรัน Setup ซ้ำจะตรวจหัวตารางและหยุดหากพบหัวคอลัมน์ไม่ตรง จึงควรสำรองชีตก่อน.

## แก้ปัญหาเบื้องต้น

- **`ยังไม่ได้ตั้งค่า APPS_SCRIPT_URL`** — เพิ่ม Environment Variable ใน Vercel แล้ว Redeploy
- **API ตอบ HTML แทน JSON** — ตรวจว่า Apps Script deploy เป็น Web App, URL ลงท้าย `/exec`, ตั้ง access เป็น Anyone และใช้ URL ของ deployment ไม่ใช่ URL editor
- **Apps Script ขอให้ Sign in / Permission denied** — ตรวจการตั้ง Who has access และข้อจำกัดของ Google Workspace
- **`Setup key ไม่ถูกต้อง`** — ตรวจค่าใน Script Properties ชื่อ `IMS_SETUP_KEY` และค่าที่กรอก ต้องตรงกันทุกตัวอักษร
- **`Missing sheet`** — เปิด `/setup.html` แล้วทำ Setup; หากเป็นคลังใหม่ ให้ใช้ Admin → Manage warehouses สร้างแท็บก่อน หรือเช็กว่าชื่อแท็บ/หัวตารางตรงกับ Warehouse code
- **แก้ Code.gs แล้วแต่ระบบทำงานแบบเดิม** — ไป Deploy → Manage deployments → Edit → New version → Deploy
- **Vercel Function timeout** — ตรวจ Apps Script Executions และ Google Sheet ว่ามีข้อมูลจำนวนมากหรือมีการเรียกพร้อมกันสูงหรือไม่

## ข้อควรทราบด้านความปลอดภัย

Apps Script Web App ใช้ Execute as Me และ Anyone จึงมีสิทธิ์ทำงานกับชีตในนามเจ้าของบัญชี แต่ Apps Script API ตรวจ Session และ Role ก่อนคำสั่งข้อมูล ระบบนี้เหมาะกับทีมขนาดเล็ก/ปริมาณงานไม่สูง ควรเปลี่ยนรหัสตัวอย่าง จำกัดผู้ใช้ Admin สำรองชีตเป็นระยะ และอย่าแชร์ `APPS_SCRIPT_URL` พร้อม Setup Key ในพื้นที่สาธารณะ

Apps Script Cache สำหรับ Session อาจหมดอายุก่อนเวลาที่ระบุได้ตามธรรมชาติของ Cache ทำให้ผู้ใช้อาจต้องเข้าสู่ระบบใหม่ หากมีธุรกรรมพร้อมกันจำนวนมาก Google Sheet อาจเกิดการชนกันของการปรับยอด จึงควรทดสอบด้วยข้อมูลจำลองก่อนใช้เป็นระบบคลังหลัก


## บังคับเก็บ SN/IMEI ใน Stock Audit

- การตัดสินว่า Part ใดต้องเก็บ Serial อิงจาก mapping ใน `Part_Serials` **ของคลังที่เลือกเท่านั้น** หากต้องเริ่มใช้กับ Part ใหม่ ให้ Admin นำเข้า mapping แรกผ่าน **Stock Audit → นำเข้า SN/IMEI** ก่อน; หน้าจอจะ refresh ข้อมูลหลังนำเข้า
- เมื่อยิง/พิมพ์ `Part_No` ของ Part ที่ถูกติดตาม ระบบเปิดหน้าต่างให้กรอก `Serial_No` หรือ `IMEI` (อย่างน้อยหนึ่งค่า) ก่อนเพิ่มหนึ่งเครื่องเข้าคิว ผู้ใช้กรอกด้วยคีย์บอร์ดหรือปืนยิงบาร์โค้ดที่ส่งข้อมูลเหมือนคีย์บอร์ดได้
- ถ้า SN/IMEI มี mapping ในคลังเดียวกัน ระบบตรวจว่าเป็น Part เดียวกัน; ถ้าผูกกับ Part อื่นจะไม่ให้เพิ่ม ถ้าเป็น ID ใหม่ ระบบจะรอจนยืนยัน Audit ทั้งชุด แล้วจึงเพิ่ม/อัปเดต mapping ใน `Part_Serials` ของคลังปัจจุบันเท่านั้น
- ถ้ายิง SN/IMEI ที่มี mapping อยู่แล้วโดยตรง ระบบจับคู่ Part และเพิ่มหนึ่งเครื่องโดยไม่เปิดหน้าต่างซ้ำ; การยิง SN และ IMEI ของอุปกรณ์เดียวกันซ้ำจะไม่นับซ้ำ
- คิวแสดงจำนวนเครื่องที่มี SN/IMEI; Part ที่ติดตาม serial แก้จำนวนด้วยการพิมพ์ยอดไม่ได้ ให้ลบแล้วสแกนรายเครื่องใหม่แทน และไม่อนุญาตนำเข้า Excel ที่ให้เฉพาะยอดรวมของ Part ที่ติดตาม serial เพราะไม่มีข้อมูลระบุเครื่อง
- เมื่อยืนยัน ระบบบันทึกสรุปจำนวนเดิมใน `Stock-Audit` และเพิ่มคอลัมน์ `Serial_Nos` / `IMEIs` ใน `Audit_Logs` ของคลังนั้น โดยเก็บ serial ของแต่ละ Part เป็น JSON array เพื่อให้คงความสัมพันธ์กับ `Audit_ID` เดิมและตรวจย้อนกลับได้ การเปลี่ยนหัวคอลัมน์เป็นแบบ append-only; Setup จะเติมสองคอลัมน์ให้ `Audit_Logs` เก่าทุกคลังโดยไม่ลบแถวเดิม
- Staff ยังคงทำงานได้เฉพาะคลังที่บัญชีผูกไว้; การตรวจ mapping, เพิ่ม mapping จาก Audit และบันทึก Audit ใช้ `Warehouse_Code` ที่เลือกฝั่ง Apps Script ไม่ยอมรับการส่งรหัสคลังอื่นจากหน้าเว็บ

## ใช้ Tailwind CSS แบบ Production (ไม่โหลด CDN)

หน้าเว็บใช้ไฟล์ที่ build ไว้ `tailwind.generated.css` แทน `https://cdn.tailwindcss.com` และ Vercel เสิร์ฟไฟล์นี้เป็น static asset โดยตรง จึงไม่ต้องสั่ง Vercel ติดตั้ง Tailwind ตอนเปิดหน้าเว็บ

หลังแก้ Tailwind class ใน `index.html` หรือ `audit-serial-overrides.js` ให้ build แล้ว Commit ไฟล์ CSS ที่สร้างใหม่ด้วย:

```text
cd vercel-app
npm ci
npm run build:css
```

บนเครื่อง Windows ที่โฟลเดอร์โปรเจกต์มีเครื่องหมาย `&` ในชื่อ (เช่นโฟลเดอร์ชุดนี้) ให้ใช้ `build-css.cmd` ใน `vercel-app` แทนคำสั่ง `npm run build:css` เพื่อหลีกเลี่ยงการตีความ path โดย `cmd.exe`:

```text
cd vercel-app
npm.cmd ci
.\build-css.cmd
```

ตรวจว่า `tailwind.generated.css` มีการเปลี่ยนแปลง แล้ว Commit/Push ไฟล์นี้พร้อม `index.html`; ไม่ต้องตั้ง Build Command เพิ่มใน Vercel หากใช้ CSS artifact ที่ Commit แล้ว คลาสที่ประกอบชื่อแบบ dynamic ต้องเพิ่มชื่อ class เต็มไว้ใน source หรือ safelist ใน `tailwind.config.js` เพื่อไม่ให้ถูกตัดออกระหว่าง build

## วินิจฉัย `/api/ims` 502 / 504 หลัง Deploy

Proxy รุ่นนี้ไม่บันทึก `APPS_SCRIPT_URL` หรือ request body ลง log แต่สร้าง `requestId` แยกต่อคำขอ แสดง ID นี้ใน popup เมื่อเกิด error และเขียน ID, action, stage, upstream status/content type และระยะเวลาใน Vercel Function Logs

1. หลัง Push ให้รอ Production deployment สำเร็จ แล้วเปิดหน้าเว็บใหม่ ลอง Login/เรียกข้อมูลหนึ่งครั้ง และจด `Request ID` ที่แสดงใน popup
2. เปิด Vercel Project → **Deployments** → deployment ล่าสุด → **Functions / Logs** แล้วค้น Request ID เพื่อดูว่า fail ที่ `upstream-fetch`, `upstream-read` หรือ upstream ส่ง HTTP/HTML กลับมา (log ไม่บันทึก URL เต็มหรือข้อมูลลับ)
3. ถ้าได้ข้อความ Apps Script ส่ง HTML ให้ตรวจใน Project Settings → Environment Variables ว่า `APPS_SCRIPT_URL` อยู่ใน Environment ที่ใช้จริง (Production/Preview ตาม deployment), ลงท้าย `/exec`, และตรงกับ Web App deployment รุ่นปัจจุบัน; ใน Apps Script ตรวจ Execute as = **Me** และ Who has access = **Anyone** ตามคู่มือตั้งค่า แล้ว Deploy เป็น New version
4. ถ้า upstream แสดง HTTP error หรือ permission/sign-in ให้เปิด Apps Script → **Executions** ดูเวลาเดียวกันเพื่ออ่านข้อความ exception; การตอบ JSON ที่เป็น session หมดอายุหรือสิทธิ์ไม่พอจะถูกส่งกลับเป็น 401/403/400 ไม่ถูกเรียกรวมเป็น 502
5. Proxy กำหนด timeout 8 วินาทีเพื่อส่ง diagnostic ก่อน function ถูกตัดโดย runtime ทั่วไป หากได้ 504 ให้ตรวจ Apps Script Executions ว่าคำขอเริ่ม/จบหรือยัง และตรวจ `Audit_Logs` ด้วยเวลา, Part และผู้บันทึกก่อนกดบันทึกซ้ำ เพราะ Apps Script อาจเขียนเสร็จแล้วแต่ response กลับไม่ทัน; ระบบจงใจ **ไม่ retry การเขียนอัตโนมัติ** เพื่อป้องกัน Stock Audit ซ้ำ
6. การปรับข้อความและ log ช่วยชี้สาเหตุ แต่ยังไม่ยืนยัน root cause ของ Production deployment ที่เกิดก่อน Push รุ่นนี้; ต้องเทียบ Request ID กับ Function Logs และ Apps Script Executions หลัง Deploy จึงจะระบุได้ว่าเป็น URL/access, timeout, runtime error หรือปัญหาอื่น

## ข้อความ asynchronous listener ใน Console

ข้อความ `A listener indicated an asynchronous response by returning true, but the message channel closed before a response was received` เพียงอย่างเดียวไม่ระบุต้นทาง และมักเกิดจาก browser extension/content script ที่ดักข้อความของเบราว์เซอร์ ไม่ใช่หลักฐานว่าเป็นข้อผิดพลาดจาก IMS โดยตรง ให้ทดสอบหน้าเดียวกันใน Incognito ที่ปิด extensions หรือปิด extensions ชั่วคราวทีละตัว หากข้อความหาย แสดงว่าส่วนขยายเป็นต้นทาง; หากยังเกิด ให้เก็บบรรทัด stack trace และไฟล์/source ที่ DevTools ระบุ แล้วค่อยตรวจเทียบโค้ดหน้าเว็บ ห้ามกลบ error ด้วยการปิด console เพราะจะซ่อนสาเหตุจริง

## เช็กลิสต์ UI มือถือและข้อจำกัดการทดสอบ

ปุ่ม Scan, ปุ่มยืนยัน และช่องพิมพ์ใน Stock Audit กำหนดความสูงขั้นต่ำและ responsive classes ไว้แล้ว; หน้าต่างรับ SN/IMEI ใช้ SweetAlert2 และรองรับคีย์บอร์ด/ปืนแบบ keyboard wedge การเปลี่ยนครั้งนี้ตรวจโครงสร้าง responsive จาก CSS และ class ใน source แต่ไม่ได้ทดสอบบนมือถือจริงหรือ Browser Preview ใน Production; ก่อนใช้งานจริงให้เปิดเมนู Stock Audit บนจอมือถือ, ทดสอบ Part ที่มี mapping, ทดลองยกเลิก modal, ป้อน SN ผิดคลัง/ผิด Part และตรวจคิวก่อนยืนยัน
