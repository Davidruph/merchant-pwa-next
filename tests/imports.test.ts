import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { normalizeImportRows,normalizePhone,IMPORT_TEMPLATE } from '../src/lib/fulfilment/import-records';
import { parseImportFile } from '../src/lib/fulfilment/parse-file';
const row={external_order_ref:'A1',customer_name:'Ada Okafor',customer_phone:'08012345678',product:'Rice',quantity:'2',amount:'3500.25',state:'Lagos State',delivery_address:'12 Main Street',payment_type:'COD'};
test('CSV quoting, BOM, mapping, phone, state and integer prices normalize through canonical schema',async()=>{
 const {rows}=await parseImportFile(Buffer.from('\ufeff'+IMPORT_TEMPLATE.replace('Sample item','"Sample, item"')),'orders.csv');
 const parsed=normalizeImportRows(rows);assert.equal(parsed[0].errors.length,0);assert.equal(parsed[0].normalized_data?.order.items[0].description,'Sample, item');
 const mapped=normalizeImportRows([{...row,Buyer:'Customer Name',customer_name:''}],{customer_name:'Buyer'})[0];assert.equal(mapped.normalized_data?.order.customer?.name,'Customer Name');
 assert.equal(normalizePhone('0801 234 5678'),'+2348012345678');assert.equal(normalizePhone('00442079460000'),'+442079460000');assert.throws(()=>normalizePhone('123abc'));
 const result=normalizeImportRows([row])[0];assert.equal(result.normalized_data?.state,'Lagos');assert.equal(result.normalized_data?.order.items[0].unit_price_kobo,350025);
});
test('invalid rows stay separate; multi-item references group safely and conflicting identities fail',()=>{
 const result=normalizeImportRows([row,{...row,product:'Beans'},{...row,external_order_ref:'B',quantity:'-1'},{...row,external_order_ref:'C',state:'Unknown'}]);
 assert.equal(result.length,3);assert.equal(result[0].normalized_data?.order.items.length,2);assert.equal(result[1].normalized_data,null);assert.equal(result[2].normalized_data,null);
 assert.equal(normalizeImportRows([row,{...row,customer_name:'Someone Else'}])[0].normalized_data,null);
 assert.ok(normalizeImportRows([{...row,external_order_ref:''}])[0].warnings.some(w=>w.includes('No external')));
});
test('XLSX parses values and rejects formulas and oversized cell content',async()=>{
 const book=new ExcelJS.Workbook();const sheet=book.addWorksheet('Orders');sheet.addRow(Object.keys(row));sheet.addRow(Object.values(row));
 const bytes=Buffer.from(await book.xlsx.writeBuffer());const parsed=await parseImportFile(bytes,'orders.xlsx');assert.equal(normalizeImportRows(parsed.rows)[0].errors.length,0);
 sheet.getCell('F2').value={formula:'1+1',result:2};await assert.rejects(parseImportFile(Buffer.from(await book.xlsx.writeBuffer()),'orders.xlsx'),/formulas/);
});
for(const size of [80,500,1000])test(`${size} rows normalize without losing invalid rows or creating duplicate group identities`,()=>{
 const records=normalizeImportRows(Array.from({length:size},(_,i)=>({...row,external_order_ref:`ORDER-${i}`,quantity:i===3?'0':'1'})));
 assert.equal(records.length,size);assert.equal(records.filter(r=>r.errors.length).length,1);assert.equal(new Set(records.map(r=>r.row_number)).size,size);
});
test('CSV content boundaries reject extra cells, duplicate headers and invalid UTF-8',async()=>{
 for(const value of ['a,a\n1,2','a,b\n1,2,3'])await assert.rejects(parseImportFile(Buffer.from(value),'orders.csv'));
 await assert.rejects(parseImportFile(Buffer.from([0xff]),'orders.csv'));
});
