// Catálogo oficial: 66 livros = 1.189 capítulos
window.LIVROS_BIBLIA = [
  { id: '01_genesis', nome: 'Gênesis', caps: 50 },
  { id: '02_exodo', nome: 'Êxodo', caps: 40 },
  { id: '03_levitico', nome: 'Levítico', caps: 27 },
  { id: '04_numeros', nome: 'Números', caps: 36 },
  { id: '05_deuteronomio', nome: 'Deuteronômio', caps: 34 },
  { id: '06_josue', nome: 'Josué', caps: 24 },
  { id: '07_juizes', nome: 'Juízes', caps: 21 },
  { id: '08_rute', nome: 'Rute', caps: 4 },
  { id: '09_1samuel', nome: '1 Samuel', caps: 31 },
  { id: '10_2samuel', nome: '2 Samuel', caps: 24 },
  { id: '11_1reis', nome: '1 Reis', caps: 22 },
  { id: '12_2reis', nome: '2 Reis', caps: 25 },
  { id: '13_1cronicas', nome: '1 Crônicas', caps: 29 },
  { id: '14_2cronicas', nome: '2 Crônicas', caps: 36 },
  { id: '15_esdras', nome: 'Esdras', caps: 10 },
  { id: '16_neemias', nome: 'Neemias', caps: 13 },
  { id: '17_ester', nome: 'Ester', caps: 10 },
  { id: '18_jo', nome: 'Jó', caps: 42 },
  { id: '19_salmos', nome: 'Salmos', caps: 150 },
  { id: '20_proverbios', nome: 'Provérbios', caps: 31 },
  { id: '21_eclesiastes', nome: 'Eclesiastes', caps: 12 },
  { id: '22_cantares', nome: 'Cântico dos Cânticos', caps: 8 },
  { id: '23_isaias', nome: 'Isaías', caps: 66 },
  { id: '24_jeremias', nome: 'Jeremias', caps: 52 },
  { id: '25_lamentacoes', nome: 'Lamentações', caps: 5 },
  { id: '26_ezequiel', nome: 'Ezequiel', caps: 48 },
  { id: '27_daniel', nome: 'Daniel', caps: 12 },
  { id: '28_oseias', nome: 'Oséias', caps: 14 },
  { id: '29_joel', nome: 'Joel', caps: 3 },
  { id: '30_amos', nome: 'Amós', caps: 9 },
  { id: '31_obadias', nome: 'Obadias', caps: 1 },
  { id: '32_jonas', nome: 'Jonas', caps: 4 },
  { id: '33_miqueias', nome: 'Miquéias', caps: 7 },
  { id: '34_naum', nome: 'Naum', caps: 3 },
  { id: '35_habacuque', nome: 'Habacuque', caps: 3 },
  { id: '36_sofonias', nome: 'Sofonias', caps: 3 },
  { id: '37_ageu', nome: 'Ageu', caps: 2 },
  { id: '38_zacarias', nome: 'Zacarias', caps: 14 },
  { id: '39_malaquias', nome: 'Malaquias', caps: 4 },
  { id: '40_mateus', nome: 'Mateus', caps: 28 },
  { id: '41_marcos', nome: 'Marcos', caps: 16 },
  { id: '42_lucas', nome: 'Lucas', caps: 24 },
  { id: '43_joao', nome: 'João', caps: 21 },
  { id: '44_atos', nome: 'Atos', caps: 28 },
  { id: '45_romanos', nome: 'Romanos', caps: 16 },
  { id: '46_1corintios', nome: '1 Coríntios', caps: 16 },
  { id: '47_2corintios', nome: '2 Coríntios', caps: 13 },
  { id: '48_galatas', nome: 'Gálatas', caps: 6 },
  { id: '49_efesios', nome: 'Efésios', caps: 6 },
  { id: '50_filipenses', nome: 'Filipenses', caps: 4 },
  { id: '51_colossenses', nome: 'Colossenses', caps: 4 },
  { id: '52_1tessalonicenses', nome: '1 Tessalonicenses', caps: 5 },
  { id: '53_2tessalonicenses', nome: '2 Tessalonicenses', caps: 3 },
  { id: '54_1timoteo', nome: '1 Timóteo', caps: 6 },
  { id: '55_2timoteo', nome: '2 Timóteo', caps: 4 },
  { id: '56_tito', nome: 'Tito', caps: 3 },
  { id: '57_filemom', nome: 'Filemom', caps: 1 },
  { id: '58_hebreus', nome: 'Hebreus', caps: 13 },
  { id: '59_tiago', nome: 'Tiago', caps: 5 },
  { id: '60_1pedro', nome: '1 Pedro', caps: 5 },
  { id: '61_2pedro', nome: '2 Pedro', caps: 3 },
  { id: '62_1joao', nome: '1 João', caps: 5 },
  { id: '63_2joao', nome: '2 João', caps: 1 },
  { id: '64_3joao', nome: '3 João', caps: 1 },
  { id: '65_judas', nome: 'Judas', caps: 1 },
  { id: '66_apocalipse', nome: 'Apocalipse', caps: 22 }
];

// Gera os 365 dias exatamente com 1.189 capítulos (94 dias de 4 caps + 271 dias de 3 caps)
window.PLANO_ANUAL = (() => {
  const todosCaps = [];
  for (const livro of window.LIVROS_BIBLIA) {
    for (let c = 1; c <= livro.caps; c++) {
      todosCaps.push({ livroId: livro.id, livroNome: livro.nome, capitulo: c });
    }
  }

  const TOTAL_DIAS = 365;
  const EXTRAS = todosCaps.length - TOTAL_DIAS * 3; // 94 dias com 4 capítulos

  const plano = [];
  let cursor = 0;

  for (let dia = 1; dia <= TOTAL_DIAS; dia++) {
    const acumAtual = Math.floor((dia * EXTRAS) / TOTAL_DIAS);
    const acumAnt = Math.floor(((dia - 1) * EXTRAS) / TOTAL_DIAS);
    const qtd = 3 + (acumAtual > acumAnt ? 1 : 0);

    const leituras = todosCaps.slice(cursor, cursor + qtd);
    cursor += qtd;

    const arquivos = [...new Set(leituras.map((l) => l.livroId))];

    plano.push({
      dia,
      qtd,
      leituras,
      arquivos
    });
  }

  return plano;
})();
