# RondaSegura — PRD

## Visão
App móvel (Expo / React Native) para empresas de Segurança Privada efetuarem rondas em fábricas com leitura de QR Codes nos pontos de controlo, gerando relatório final enviado ao cliente por WhatsApp/Email.

## Personas
- **Segurança**: usa a app em terreno; identifica-se com Nome + Apelido + Nº Mecanográfico (sem login).
- **Admin** (único): acede a área restrita por email/password (admin@ronda.pt / Admin@2026); vê histórico, edita e elimina rondas; gere os pontos de QR.

## Funcionalidades MVP
1. **Onboarding do Segurança** — 3 campos obrigatórios + dados opcionais do cliente.
2. **Ronda Ativa** — lista de pontos (com estado validado/pendente) + cronómetro + métricas.
3. **Leitura de QR Code** — câmara full-screen (expo-camera).
4. **Validação de Ponto** — hora, GPS (expo-location), foto opcional (expo-image-picker) e nota.
5. **Relatório Final** — resumo dos pontos validados; envio via **wa.me** (WhatsApp) e **mailto:** (Email) — zero custo.
6. **Persistência** — ao terminar/enviar, a ronda é gravada em MongoDB.
7. **Área Admin** — login JWT, dashboard com pesquisa, detalhe da ronda com edição completa (incluindo notas e remoção de pontos), gestão de checkpoints (CRUD).

## Tecnologia
- **Backend**: FastAPI + Motor (MongoDB), passlib[bcrypt] + python-jose (JWT HS256, 24h).
- **Frontend**: Expo Router 6 (SDK 54), expo-camera, expo-location, expo-image-picker, expo-image, expo-secure-store, AsyncStorage.
- **Identidade visual**: Dark-First Utility — paleta obsidian + acento safety amber (#F5A623).

## Endpoints API (`/api`)
- `POST /auth/login`, `GET /auth/me`
- `GET /checkpoints` (público), `POST /checkpoints`, `PUT /checkpoints/{id}`, `DELETE /checkpoints/{id}` (admin)
- `POST /rounds` (público — submissão pelo segurança)
- `GET /rounds`, `GET /rounds/{id}`, `PUT /rounds/{id}`, `DELETE /rounds/{id}` (admin)

## Próximos Passos (pós-MVP)
- Monetização: tornar a app paga (assinaturas via Stripe quando o cliente decidir).
- Geração nativa de QR Codes imprimíveis a partir do admin.
- Notificações ao admin quando uma ronda é submetida.
- Relatório em PDF anexado ao email.
