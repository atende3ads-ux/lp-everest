# LP Everest Digital · Everest Cloud

Protótipo para aprovação da landing page "[LP] Everest Digital - Data Center", feito a partir da copy aprovada e da identidade do site everestdigital.com.br.

**Link de aprovação:** https://aprovacoes.3ads.com.br/lp-everest/

A página tem `noindex, nofollow` e não aparece em buscadores.

## Estrutura

Segue as seções da copy, na ordem:

1. Hero Everest Cloud, com as 4 provas (Tier III, capital nacional, dados no Brasil, 24x7)
2. Quando rever a infraestrutura (4 gatilhos)
3. Soluções (Cloud, Serviços Gerenciados, Observabilidade, IA), cada uma com o seu CTA
4. Diferenciais (6)
5. Como funciona (6 etapas)
6. Estrutura, certificações, reconhecimentos e clientes
7. Dúvidas (FAQ)
8. Formulário de diagnóstico em 5 etapas (Contato → Frente → Ambiente → Motivo → Empresa). A pessoa não vê a contagem nem os nomes das etapas: só uma trilha que termina no símbolo da montanha, que já começa em 20% e avança rápido (50%, 68%, 84%, 94%), com "Quase lá" perto do fim
9. Rodapé com contatos e CNPJ

## Arquivos

- `index.html`: a página
- `assets/css/style.css`: estilos (Figtree nos títulos, regular com destaques em bold; Poppins no texto e nos botões; botões em âmbar sólido #F6B328; ícones de linha por tópico; tinta #101820)
- `assets/js/main.js`: cabeçalho, animações de entrada, FAQ, CTAs que pré-marcam a frente no formulário, máscara de telefone e validação
- `assets/js/boot.js`: ativa os estilos progressivos sem JavaScript inline
- `assets/js/consent.js`: preferências de cookies e carregamento do GTM na versão de produção
- `lead-submit.php`: valida o envio e encaminha ao Apps Script por HTTPS, sem expor o destino no navegador
- `apps-script/Code.gs`: atualiza uma linha por visitante na planilha de leads do Atendimento
- `assets/img/`: imagens do site da Everest convertidas para WebP
- `assets/fonts/`: Figtree e Poppins servidas localmente, com licenças OFL

## Publicação preparada

O domínio final é `https://cloud.everestdigital.com.br/`, com document root
`/home2/hg3ads37/cloud.everestdigital.com.br` na hospedagem 3ADS UX.

O arquivo `.cpanel.yml` copia os arquivos e o redirecionamento HTTPS para esse diretório e executa
`deploy/prepare-production.sh`. A transformação adiciona o canonical e os
metadados sociais do domínio final e liga o formulário ao endpoint local.
A produção permanece com `noindex, nofollow` e `robots.txt` bloqueando robôs.
O protótipo de aprovação continua independente e não envia dados.

O formulário salva os campos preenchidos progressivamente e também ao sair da
página. O ID da visita mantém os dados na mesma linha; a revisão impede que um
envio antigo sobrescreva um mais novo. A coluna Status distingue `Em andamento`
de `Concluído`. Uma falha no envio final mantém o formulário aberto para tentar
novamente. A planilha privada é `Everest Cloud | Leads da LP` no Drive de
`atendimento.3ads@gmail.com`.

O arquivo de configuração do PHP deve ficar fora do document root, em
`/home2/hg3ads37/everest-cloud-lead-config.php`. Há um modelo em
`deploy/everest-cloud-lead-config.example.php`. Não versionar o segredo.

## Validação do formulário

O navegador e o PHP removem espaços nas extremidades. Nome exige duas letras
(inclusive acentuadas). Empresa e cargo exigem dois caracteres e pelo menos uma
letra ou número. O e-mail deve seguir `usuario@dominio.tld`, inclusive em serviços
gratuitos. O telefone aceita DDD de 11 a 99 e oito dígitos, ou nove começando
por 9, com prefixo 55 opcional. Números com todos os dígitos iguais são recusados.

A captura parcial envia campos inválidos em branco e ignora visitas sem nenhum
dado válido. Ela grava desde o primeiro campo válido, mesmo antes de haver e-mail
ou telefone, e atualiza a mesma linha conforme o preenchimento avança. Para concluir, é necessário
preencher o contato, marcar pelo menos uma opção por grupo, informar cargo e
escolher faturamento. O cenário é opcional.

## GTM, consentimento e segurança

- Contêiner da Everest: `GTM-NZBTZ42G`. Em 08/12/2026, a versão publicada
  estava vazia, sem tags, gatilhos ou variáveis customizadas.
- A produção define Consent Mode v2 com estatísticas e marketing negados por
  padrão. O contêiner GTM é carregado em toda visita, inclusive antes da escolha
  e após a recusa. A escolha controla o consentimento informado às tags; novas
  tags devem respeitá-la. Não há iframe `noscript`.
- A escolha é salva no `localStorage` por até 180 dias. O rodapé permite rever
  a decisão. Ao reduzir uma permissão já concedida, a página recarrega para
  aplicar o novo estado de consentimento às tags; cookies anteriores podem
  exigir limpeza pelo navegador.
- O aviso aponta para as políticas de privacidade e cookies publicadas no site
  da Everest. A revisão jurídica desses textos e da
  apresentação das categorias cabe ao responsável pela Everest.
- A CSP enviada pelo Apache permite somente os recursos usados nesta versão.
  As fontes são locais e não fazem requisições ao Google Fonts.
  Antes de publicar tags no GTM, configurar nelas as verificações de
  consentimento e revisar as origens necessárias na CSP. Tags de terceiros
  não respeitam automaticamente o Consent Mode do Google.

Para publicar por Git Version Control no cPanel, é preciso ter acesso de escrita
ao repositório `atende3ads-ux/lp-everest`. Até lá, os arquivos preparados foram
enviados diretamente ao document root.

## Pendências de conteúdo

- O `dataLayer` recebe `lead_etapa` e `lead_enviado` sem dados pessoais, para o funil no GTM/GA4.
- **Logos, selos e troféus:** inserir só os de uso autorizado (a copy pede isso). Hoje as certificações e prêmios aparecem em texto.
- **Clientes:** espaço reservado para depoimentos e cases autorizados.
- **Faixas de faturamento:** o usuário confirmou manter as faixas atuais em 09/12/2026.
- **Imagens:** o hero, Cloud, Serviços Gerenciados, Observabilidade e IA usam imagens do site atual (banco/IA). Sede, corredor do Data Center e foto do DCD LATAM Awards são reais. Trocar pelo banco de imagens da Everest quando houver material próprio em alta resolução.
- Retirar `noindex` e a restrição do `robots.txt` após a liberação da versão final para busca.
