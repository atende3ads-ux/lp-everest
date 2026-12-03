# LP Everest Digital · Everest Cloud (protótipo)

Protótipo para aprovação da landing page "[LP] Everest Digital - Data Center", feito a partir da copy aprovada e da identidade do site everestdigital.com.br.

**Link de aprovação:** https://aprovacoes.3ads.com.br/lp-everest/

A página tem `noindex, nofollow` e não aparece em buscadores.

## Estrutura

Segue as seções da copy, na ordem:

1. Hero Everest Cloud, com as 5 provas (Tier III, capital nacional, dados no Brasil, 24x7, Grupo Soluti)
2. Quando rever a infraestrutura (4 gatilhos)
3. Soluções (Cloud, Serviços Gerenciados, Observabilidade, IA), cada uma com o seu CTA
4. Diferenciais (6)
5. Como funciona (6 etapas)
6. Estrutura, certificações, reconhecimentos e clientes
7. Dúvidas (FAQ)
8. Formulário de diagnóstico em 5 etapas (Contato → Frente → Ambiente → Motivo → Empresa), com barra de progresso e o símbolo da montanha enchendo de âmbar a cada etapa
9. Rodapé com contatos e CNPJ

## Arquivos

- `index.html`: a página
- `assets/css/style.css`: estilos (Poppins, âmbar #F6B328, tinta #101820)
- `assets/js/main.js`: cabeçalho, animações de entrada, FAQ, CTAs que pré-marcam a frente no formulário, máscara de telefone e validação
- `assets/img/`: imagens do site da Everest convertidas para WebP

## Pendências antes de publicar

- **Formulário sem integração.** Falta ligar ao CRM ou e-mail de destino. Os pontos de ligação já existem:
  - `everest:lead-contato` (evento na `window`): sai assim que a pessoa conclui a etapa 1, com nome, empresa, e-mail e telefone. Serve para guardar o lead mesmo que ela não termine as outras etapas.
  - `everest:lead` (evento na `window`): sai no envio final, com todos os campos.
  - `dataLayer`: `lead_etapa` a cada etapa concluída (com `etapa` e `nome_etapa`) e `lead_enviado` no final, sem dados pessoais, para montar o funil no GTM/GA4.
- **Logos, selos e troféus:** inserir só os de uso autorizado (a copy pede isso). Hoje as certificações e prêmios aparecem em texto.
- **Clientes:** espaço reservado para depoimentos e cases autorizados.
- **Faixas de faturamento** do formulário são exemplo; confirmar com a Everest.
- **Imagens:** o hero, Cloud, Serviços Gerenciados, Observabilidade e IA usam imagens do site atual (banco/IA). Sede, corredor do Data Center e foto do DCD LATAM Awards são reais. Trocar pelo banco de imagens da Everest quando houver material próprio em alta resolução.
- Remover o `noindex` quando a página for para o domínio final.
