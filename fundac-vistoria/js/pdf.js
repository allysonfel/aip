// PDF simples, sem bibliotecas: páginas A4 deitadas, texto em Helvetica
// (codificação WinAnsi, cobre os acentos do português), retângulos, linhas e
// imagens JPEG. Coordenadas em pontos, com y contado de cima para baixo.

// Larguras da Helvetica (AFM padrão), caracteres 32 a 126, em milésimos do corpo.
const LARG = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const ESPECIAIS = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };
const TROCAS = { '≈': '~', '→': '->', '←': '<-', '×': '×', '−': '-', ' ': ' ' };

/** Texto em bytes WinAnsi (o que não existe vira "?"). */
function winAnsi(s) {
  const out = [];
  for (const ch0 of String(s ?? '')) {
    const ch = TROCAS[ch0] ?? ch0;
    for (const ch2 of ch) {
      const c = ch2.codePointAt(0);
      if (ESPECIAIS[ch2]) out.push(ESPECIAIS[ch2]);
      else if (c < 0x80 || (c >= 0xa0 && c <= 0xff)) out.push(c);
      else out.push(0x3f);
    }
  }
  return out;
}
const base = (c) => { const s = String.fromCharCode(c).normalize('NFD')[0].charCodeAt(0); return s >= 32 && s <= 126 ? s : 0x6e; };
export function largura(s, tam, negrito = false) {
  let w = 0;
  for (const c of winAnsi(s)) { const k = c >= 32 && c <= 126 ? c : c >= 0xc0 ? base(c) : 0x6e; w += LARG[k - 32] || 556; }
  return (w * tam * (negrito ? 1.07 : 1)) / 1000;
}
/** Quebra o texto em linhas que cabem em `max` pontos. */
export function quebrar(s, tam, max, negrito = false) {
  const linhas = [];
  for (const par of String(s ?? '').split('\n')) {
    let atual = '';
    for (const pal of par.split(/\s+/).filter(Boolean)) {
      const t = atual ? `${atual} ${pal}` : pal;
      if (largura(t, tam, negrito) <= max) { atual = t; continue; }
      if (atual) linhas.push(atual);
      // palavra maior que a linha: corta
      let p = pal;
      while (largura(p, tam, negrito) > max && p.length > 1) {
        let k = p.length - 1;
        while (k > 1 && largura(p.slice(0, k), tam, negrito) > max) k--;
        linhas.push(p.slice(0, k)); p = p.slice(k);
      }
      atual = p;
    }
    linhas.push(atual);
  }
  return linhas;
}
const esc = (bytes) => bytes.map((b) => (b === 0x28 || b === 0x29 || b === 0x5c ? `\\${String.fromCharCode(b)}` : b < 32 || b > 126 ? `\\${b.toString(8).padStart(3, '0')}` : String.fromCharCode(b))).join('');
const n = (v) => (Math.round(v * 100) / 100).toString();
const cor = (c) => { if (typeof c === 'string') { const h = c.replace('#', ''); const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255); } return c; };

export class Pdf {
  constructor(largura = 842, altura = 595) { this.W = largura; this.H = altura; this.paginas = []; this.imagens = []; }
  pagina() { this.c = []; this.paginas.push(this.c); return this; }
  texto(x, y, s, { tam = 9, negrito = false, cor: k = '#000', alinhar = 'esq' } = {}) {
    const w = alinhar === 'esq' ? 0 : largura(s, tam, negrito);
    const xx = alinhar === 'dir' ? x - w : alinhar === 'centro' ? x - w / 2 : x;
    const [r, g, b] = cor(k);
    this.c.push(`BT /${negrito ? 'F2' : 'F1'} ${n(tam)} Tf ${n(r)} ${n(g)} ${n(b)} rg ${n(xx)} ${n(this.H - y)} Td (${esc(winAnsi(s))}) Tj ET`);
    return this;
  }
  ret(x, y, w, h, { preencher = null, contorno = null, lw = 0.6 } = {}) {
    const ops = [];
    if (preencher) { const [r, g, b] = cor(preencher); ops.push(`${n(r)} ${n(g)} ${n(b)} rg`); }
    if (contorno) { const [r, g, b] = cor(contorno); ops.push(`${n(r)} ${n(g)} ${n(b)} RG ${n(lw)} w`); }
    ops.push(`${n(x)} ${n(this.H - y - h)} ${n(w)} ${n(h)} re ${preencher && contorno ? 'B' : preencher ? 'f' : 'S'}`);
    this.c.push(`q ${ops.join(' ')} Q`);
    return this;
  }
  linha(x1, y1, x2, y2, { cor: k = '#000', lw = 0.5 } = {}) {
    const [r, g, b] = cor(k);
    this.c.push(`q ${n(r)} ${n(g)} ${n(b)} RG ${n(lw)} w ${n(x1)} ${n(this.H - y1)} m ${n(x2)} ${n(this.H - y2)} l S Q`);
    return this;
  }
  /** Imagem JPEG (bytes) de wpx x hpx pixels desenhada em (x, y, w, h). */
  imagem(bytes, wpx, hpx, x, y, w, h) {
    const nome = `Im${this.imagens.length + 1}`;
    this.imagens.push({ nome, bytes, wpx, hpx });
    this.c.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(this.H - y - h)} cm /${nome} Do Q`);
    return this;
  }
  gerar() {
    const enc = new TextEncoder();
    const partes = [];
    let tam = 0;
    const offs = [];
    const put = (x) => { const b = typeof x === 'string' ? Uint8Array.from(x, (ch) => ch.charCodeAt(0) & 0xff) : x; partes.push(b); tam += b.length; };
    const obj = (num, corpo) => { offs[num] = tam; put(`${num} 0 obj\n`); for (const c of [].concat(corpo)) put(c); put('\nendobj\n'); };
    put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
    // 1 catálogo, 2 páginas, 3 e 4 fontes, imagens a partir de 5, depois páginas e conteúdos
    const nImg = this.imagens.length;
    const primeiraPag = 5 + nImg;
    const kids = this.paginas.map((_, i) => `${primeiraPag + i * 2} 0 R`).join(' ');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${this.paginas.length} >>`);
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const xobj = this.imagens.map((im, i) => `/${im.nome} ${5 + i} 0 R`).join(' ');
    this.imagens.forEach((im, i) => obj(5 + i, [`<< /Type /XObject /Subtype /Image /Width ${im.wpx} /Height ${im.hpx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`, im.bytes, '\nendstream']));
    this.paginas.forEach((c, i) => {
      const num = primeiraPag + i * 2;
      const conteudo = c.join('\n');
      obj(num, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${xobj} >> >> /Contents ${num + 1} 0 R >>`);
      obj(num + 1, [`<< /Length ${conteudo.length} >>\nstream\n`, conteudo, '\nendstream']);
    });
    const total = primeiraPag + this.paginas.length * 2;
    const xref = tam;
    let tab = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let i = 1; i < total; i++) tab += `${String(offs[i]).padStart(10, '0')} 00000 n \n`;
    put(tab);
    put(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    void enc;
    const out = new Uint8Array(tam);
    let o = 0; for (const b of partes) { out.set(b, o); o += b.length; }
    return out;
  }
}
