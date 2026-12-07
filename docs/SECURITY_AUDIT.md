# KambaGo — Estado de segurança

## Âmbito e evidência

Esta página reflecte a inspecção do código actual nas migrations 001–017, RLS,
RPCs, serviços e ecrãs. Não é uma certificação nem substitui revisão por
responsável de segurança. A auditoria detalhada, com ficheiro, risco e prioridade
para cada achado, está em
[`KAMBAGO_IMPLEMENTATION_AUDIT.md`](./KAMBAGO_IMPLEMENTATION_AUDIT.md).

## Riscos confirmados ainda não corrigidos

- Dados de perfil sensíveis, consentimentos, veículo e notificações permitem
  actualizações directas mais amplas do que o necessário (M008).
- Descoberta devolve `driver_id` e matrícula antes da aceitação e não exige
  perfil passageiro activo (M015).
- As RPCs de reserva/aceitação não validam todos os estados de motorista,
  passageiro e veículo; pedidos e estados de viagem não aplicam D5 (M008).
- Pagamentos podem ser eliminados em cascata e não têm constraint de estado ou
  unicidade por viagem/passageiro (M007); eliminação de conta apaga Auth sem
  salvaguardar histórico (M001/M009).
- Consentimento tem origem em `raw_user_meta_data` enviado pelo cliente (M001,
  M005, M013, M017).
- Ecrã de reset aceita sessão Auth normal em vez de exigir exclusivamente o
  evento/fluxo `PASSWORD_RECOVERY`.
- `supabase/.temp/linked-project.json` está versionado.

## Controlos já presentes (não equivalem a validação completa)

- Existem políticas RLS e RPCs `SECURITY DEFINER` em partes do fluxo.
- `bootstrap_first_admin` é concedido a `service_role` (M009).
- `trips` e `trip_requests` não permitem escrita directa por `authenticated`
  após M008/M011.
- Confirmação de e-mail verifica divergência entre e-mail Auth e perfil em M017.
- A pesquisa actual ao código não encontrou `mockAuth`, `isMockAuthActive` ou
  “Modo mock” nos directórios da app/serviços/store/utils.
- Armazenamento de sessão nativo usa Expo SecureStore.
- A configuração pública mobile usa `EXPO_PUBLIC_*`; nunca colocar
  `service_role`, tokens privados ou credenciais no cliente.

## Verificações e limitações

| Verificação | Estado |
|---|---|
| Leitura das migrations 001–017 e das RPCs/RLS identificadas na auditoria | **PASSOU** |
| Revisão dinâmica de permissões num Supabase local | **NÃO EXECUTADO** nesta fase |
| Verificação do projecto Supabase remoto/produção | **NÃO EXECUTADO**; não acedido |
| SMTP, redirect URLs, Auth rate limits e credenciais externas | **NÃO EXECUTADO** |
| Varredura histórica de segredos / Gitleaks | Resultado mencionado em relatórios anteriores, não reexecutado nesta fase |
| Opengrep | Resultado histórico: ferramenta indisponível; não reexecutado |
| OWASP ZAP activo | **NÃO EXECUTADO** |

Não afirmar segurança de produção com base em relatórios anteriores: a configuração
remota e a aplicação de migrations não foram verificadas.

## Acções prioritárias

1. Corrigir grants/RLS/trigger de perfil, veículos, notificações e consentimentos.
2. Corrigir as RPCs de reservas, transições e descoberta, incluindo validação de
   actor, estado e concorrência.
3. Preservar pagamentos, reservas, viagens e auditoria no fluxo de eliminação.
4. Executar testes pgTAP e de concorrência em Supabase local antes de considerar
   a ronda validada.
5. Rever SMTP e redirect URLs no painel Supabase com o responsável, sem alterar
   configuração remota nesta ronda.
