const ExcelJS = verquire('exceljs');

describe('Workbook notes', () => {
  afterEach(() => {
    delete Object.prototype.exceljsPolluted;
  });

  ['__proto__', 'constructor', 'prototype'].forEach(key => {
    ['note', 'margins', 'text'].forEach(location => {
      it(`round trips a note with ${key} in ${location} without polluting prototypes`, async () => {
        const payload =
          key === 'constructor'
            ? `"${key}": {"prototype": {"exceljsPolluted": true}},`
            : `"${key}": {"exceljsPolluted": true},`;
        const note = JSON.parse(`{
          ${location === 'note' ? payload : ''}
          "texts": [{
            ${location === 'text' ? payload : ''}
            "font": {"name": "Arial", "size": 12},
            "text": "A secure note"
          }],
          "margins": {
            ${location === 'margins' ? payload : ''}
            "insetmode": "custom",
            "inset": [0.1, 0.2, 0.3, 0.4]
          },
          "protection": {"locked": "False", "lockText": "False"},
          "editAs": "twoCells"
        }`);
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Notes');
        ws.getCell('A1').value = 'With a note';
        ws.getCell('A1').note = note;

        const buffer = await wb.xlsx.writeBuffer();
        expect({}.exceljsPolluted).to.equal(undefined);
        expect(Object.getPrototypeOf(note)).to.equal(Object.prototype);
        expect(Object.getPrototypeOf(note.margins)).to.equal(Object.prototype);
        expect(Object.getPrototypeOf(note.texts[0])).to.equal(Object.prototype);

        const loaded = new ExcelJS.Workbook();
        await loaded.xlsx.load(buffer);
        const cell = loaded.getWorksheet('Notes').getCell('A1');
        expect(cell.value).to.equal('With a note');
        expect(cell.note).to.deep.include({
          texts: [{font: {name: 'Arial', size: 12}, text: 'A secure note'}],
          margins: {insetmode: 'custom', inset: [0.1, 0.2, 0.3, 0.4]},
          protection: {locked: 'False', lockText: 'False'},
          editAs: 'twoCells',
        });
        expect({}.exceljsPolluted).to.equal(undefined);
      });
    });
  });

  it('round trips string notes and merges the defaults for rich notes', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Notes');
    ws.getCell('A1').value = 'Plain';
    ws.getCell('A1').note = 'A plain note';
    ws.getCell('B1').value = 'Rich';
    ws.getCell('B1').note = {
      texts: [{font: {bold: true}, text: 'A rich note'}],
      protection: {locked: 'False'},
    };

    const loaded = new ExcelJS.Workbook();
    await loaded.xlsx.load(await wb.xlsx.writeBuffer());
    const sheet = loaded.getWorksheet('Notes');
    expect(sheet.getCell('A1').note).to.equal('A plain note');
    expect(sheet.getCell('B1').note).to.deep.include({
      texts: [{font: {bold: true}, text: 'A rich note'}],
      margins: {insetmode: 'auto', inset: [0.13, 0.13, 0.25, 0.25]},
      protection: {locked: 'False', lockText: 'True'},
      editAs: 'absolute',
    });
  });
});
