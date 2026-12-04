const JSZip = require('jszip');

const ExcelJS = verquire('exceljs');

describe('github issues', () => {
  describe('data validation ranges are merged in numeric row order', () => {
    const readSqrefs = async buffer => {
      const zip = await JSZip.loadAsync(buffer);
      const xml = await zip.file('xl/worksheets/sheet1.xml').async('string');
      return [...xml.matchAll(/<dataValidation [^>]*sqref="([^"]+)"/g)].map(m => m[1]);
    };

    it('writes one non-overlapping sqref for cells that cross a digit boundary', async () => {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Sheet1');
      for (let row = 7; row <= 56; row++) {
        ws.getCell(`C${row}`).dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: ['"A,B,C"'],
        };
      }

      const buffer = await wb.xlsx.writeBuffer();

      // C10 sorts before C7 as a string, which used to produce overlapping ranges
      expect(await readSqrefs(buffer)).to.deep.equal(['C7:C56']);

      const wb2 = new ExcelJS.Workbook();
      await wb2.xlsx.load(buffer);
      const ws2 = wb2.getWorksheet('Sheet1');
      [7, 9, 10, 56].forEach(row => {
        expect(ws2.getCell(`C${row}`).dataValidation.type).to.equal('list');
      });
      expect(ws2.getCell('C6').dataValidation).to.equal(undefined);
      expect(ws2.getCell('C57').dataValidation).to.equal(undefined);
    });

    it('merges a rectangle spanning several columns into one sqref', async () => {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Sheet1');
      ['C', 'D'].forEach(col => {
        for (let row = 7; row <= 12; row++) {
          ws.getCell(`${col}${row}`).dataValidation = {
            type: 'list',
            formulae: ['"A,B,C"'],
          };
        }
      });

      const buffer = await wb.xlsx.writeBuffer();

      expect(await readSqrefs(buffer)).to.deep.equal(['C7:D12']);
    });
  });
});
