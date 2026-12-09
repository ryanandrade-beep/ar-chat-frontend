import {
  digitos, mascaraCpf, mascaraCnpj, mascaraTelefone, documentoValido, nomeDePessoaValido, emailEstritoValido,
} from '../mascaras';

describe('máscaras de digitação', () => {
  test('digitos remove tudo que não é número', () => {
    expect(digitos('(44) 3672-1440')).toBe('4436721440');
  });

  test('mascaraCpf formata e limita a 11 dígitos', () => {
    expect(mascaraCpf('52998224725')).toBe('529.982.247-25');
    expect(mascaraCpf('529982247259999')).toBe('529.982.247-25');
  });

  test('mascaraCnpj formata o CNPJ', () => {
    expect(mascaraCnpj('07427254000130')).toBe('07.427.254/0001-30');
  });

  test('mascaraTelefone aceita fixo e celular', () => {
    expect(mascaraTelefone('4436721440')).toBe('(44) 3672-1440');
    expect(mascaraTelefone('44999990000')).toBe('(44) 99999-0000');
    expect(mascaraTelefone('')).toBe('');
  });
});

describe('validação de documento', () => {
  test('aceita CPF e CNPJ com dígitos verificadores corretos', () => {
    expect(documentoValido('529.982.247-25', 'CPF')).toBe(true);
    expect(documentoValido('07.427.254/0001-30', 'CNPJ')).toBe(true);
  });

  test('recusa dígito errado, tamanho errado e números repetidos', () => {
    expect(documentoValido('529.982.247-24', 'CPF')).toBe(false);
    expect(documentoValido('5299822472', 'CPF')).toBe(false);
    expect(documentoValido('111.111.111-11', 'CPF')).toBe(false);
    expect(documentoValido('07.427.254/0001-31', 'CNPJ')).toBe(false);
  });
});

describe('validação de nome e e-mail', () => {
  test('nome de pessoa', () => {
    expect(nomeDePessoaValido('Arthur Mian')).toBe(true);
    expect(nomeDePessoaValido('A')).toBe(false);
    expect(nomeDePessoaValido('123')).toBe(false);
  });

  test('e-mail', () => {
    expect(emailEstritoValido('contato@saopedro.com.br')).toBe(true);
    expect(emailEstritoValido('contato@@saopedro')).toBe(false);
    expect(emailEstritoValido('sem-arroba.com')).toBe(false);
  });
});
