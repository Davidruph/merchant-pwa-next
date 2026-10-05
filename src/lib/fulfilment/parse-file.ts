import { parse } from 'csv-parse/sync';
import ExcelJS from 'exceljs';
import { MAX_FILE_BYTES, MAX_IMPORT_ROWS } from './import-records';

// Bound the uncompressed XLSX before any shared-string cache or XML parsing.
function checkZipBudget(bytes:Buffer) {
 let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(bytes.readUInt32LE(i)===0x06054b50){end=i;break;}
 if(end<0)throw new Error('Invalid XLSX archive.');
 const count=bytes.readUInt16LE(end+10);let offset=bytes.readUInt32LE(end+16);let total=0;
 if(count>1000||bytes.readUInt16LE(end+4)!==0)throw new Error('Spreadsheet archive exceeds limits.');
 for(let i=0;i<count;i++) {
  if(offset+46>bytes.length||bytes.readUInt32LE(offset)!==0x02014b50)throw new Error('Invalid spreadsheet directory.');
  const size=bytes.readUInt32LE(offset+24);total+=size;
  if(size===0xffffffff||total>30*1024*1024)throw new Error('Expanded spreadsheet exceeds 30 MB.');
  const nameLength=bytes.readUInt16LE(offset+28),extra=bytes.readUInt16LE(offset+30),comment=bytes.readUInt16LE(offset+32);
  const name=bytes.subarray(offset+46,offset+46+nameLength).toString();
  if(/vbaProject|externalLinks/i.test(name))throw new Error('Macros and external links are not supported.');
  offset+=46+nameLength+extra+comment;
 }
}
export async function parseImportFile(bytes:Buffer,filename:string):Promise<{headers:string[];rows:Record<string,string>[]}> {
 if(!bytes.length||bytes.length>MAX_FILE_BYTES)throw new Error('File must be between 1 byte and 5 MB.');
 let matrix:string[][]=[];
 if(/\.csv$/i.test(filename)) {
  // Reject invalid UTF-8 rather than silently changing names or references.
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  matrix=parse(text,{bom:true,skip_empty_lines:true,max_record_size:100000,to:MAX_IMPORT_ROWS+2});
 } else if(/\.xlsx$/i.test(filename)) {
  checkZipBudget(bytes);
  // Archive expansion is bounded above; formulas are rejected, never evaluated.
  const workbook=new ExcelJS.Workbook();
  await workbook.xlsx.load(new Uint8Array(bytes).buffer);
  let sheets=0;
  for(const sheet of workbook.worksheets) {
   sheets++;if(sheets>1)throw new Error('Use one worksheet per import.');
   if(sheet.rowCount>MAX_IMPORT_ROWS+1||sheet.columnCount>64)throw new Error('Spreadsheet exceeds row or column limits.');
   for(let index=1;index<=sheet.rowCount;index++) {
    const row=sheet.getRow(index);
    if(row.number>MAX_IMPORT_ROWS+1||row.cellCount>64)throw new Error('Spreadsheet exceeds row or column limits.');
    const values:string[]=[];
    for(let column=1;column<=row.cellCount;column++) {
     const cell=row.getCell(column);const value=cell.value;
     if(value&&typeof value==='object'&&('formula' in value||'sharedFormula' in value))throw new Error('Replace spreadsheet formulas with plain values.');
     const text=cell.text;if(text.length>10000)throw new Error('Cell too large.');values.push(text);
    }
    if(values.some(v=>v.trim()))matrix.push(values);
   }
  }
 } else throw new Error('Upload CSV or XLSX.');
 if(matrix.length<2||matrix.length>MAX_IMPORT_ROWS+1)throw new Error(`Provide 1–${MAX_IMPORT_ROWS} rows.`);
 const headers=matrix.shift()!.map(h=>h.trim());
 if(headers.length>64||headers.some(h=>!h||h.length>120)||new Set(headers).size!==headers.length)throw new Error('Use unique, nonempty column headings (up to 64 columns).');
 const rows=matrix.map(cells=>{if(cells.length>headers.length)throw new Error('Row has extra columns.');return Object.fromEntries(headers.map((h,i)=>[h,cells[i]??'']));});
 return {headers,rows};
}
