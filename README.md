# Sistemi per Menaxhimin e Financave te Biznesit

Projekt individual ne lenden **Projekt (Praktike Profesionale)**, Semestri V, viti akademik 2026/2027.
Fakulteti i Shkencave Kompjuterike, Universiteti "Ukshin Hoti" Prizren. Prof. Endrit Fetahi.

## Pershkrimi

Bizneset e vogla shpesh i ndjekin shpenzimet dhe faturat ne Excel ose ne leter, gje qe sjell gabime dhe humbje te dhenash.
Ky sistem ofron nje vend te vetem ku bizneset regjistrojne transaksionet, krijojne fatura, paguajne rrogat dhe shohin gjendjen financiare.

## Perdoruesit dhe rolet

| Roli | Çfare mund te beje |
|---|---|
| **Pronari** | Gjithcka: transaksione, klientë, fatura, rrogat dhe bonuset, krijon kontabilistë dhe punonjës, anulon pagesa |
| **Kontabilisti** | Transaksione, klientë, fatura, rrogat dhe bonuset (nuk fshin dhe nuk anulon) |
| **Punonjesi** | Regjistron vetem shitje dhe sheh shitjet e veta; kryefaqja i tregon shitjet e sotme |

## Teknologjite

| Shtresa | Teknologjia |
|---|---|
| Frontend | React 18, React Router 7, Vite |
| Backend | Node.js (Express 5), REST API (JSON) |
| Databaza | MySQL |
| Autentikimi | JWT (HS256), bcrypt |
| Testimi | `node:test` (teste automatike te API-t), Postman |

## Struktura e projektit

```
.
├── backend/
│   ├── server.js, app.js      # nisja e serverit dhe konfigurimi i Express
│   ├── config/                # lidhja me MySQL, konstantet
│   ├── routes/                # adresat e API-t
│   ├── middleware/            # verifyToken, checkRole, rateLimit, trajtimi i gabimeve
│   ├── controllers/           # logjika e endpoint-eve dhe query-t SQL
│   ├── utils/                 # validimi i inputit, AppError
│   ├── database/              # schema.sql, payroll.sql dhe seed.js (te dhena demo)
│   ├── tests/                 # testet automatike (npm test)
│   └── docs/                  # koleksioni i Postman
├── frontend/                  # React (Vite): faqet, komponentet, services, hooks
├── docs/                      # raportet dhe diagramet
└── README.md
```

## Si ekzekutohet projekti (zhvillim)

Nevojitet **Node.js 20+** dhe **MySQL** (p.sh. XAMPP).

1. Krijo databazen `financa_db` ne MySQL (phpMyAdmin) dhe importo `backend/database/schema.sql`.
2. Backend-i, ne folderin `backend/`:
   ```
   npm install
   ```
   Kopjo `.env.example` ne `.env` dhe vendos vlerat e tua (`DB_PASS`, dhe `JWT_SECRET` me nje varg te rastesishem e te gjate). Skedari `.env` nuk ngarkohet ne GitHub.
3. Te dhenat demo (opsionale):
   ```
   npm run seed
   npm run dev
   ```
   Serveri punon ne `http://localhost:5000`. Kontrolli: `GET /api/health`.
4. Frontend-i, ne nje terminal tjeter, ne folderin `frontend/`:
   ```
   npm install
   npm run dev
   ```
   Hape `http://localhost:5173`.

Llogarite demo (pas `npm run seed`), fjalekalimi `Demo1234!`: `pronar@demo.com`, `kontabilist@demo.com`, `punjonjes@demo.com`.

## Si ekzekutohet ne modalitetin e prodhimit (nje URL e vetme)

Backend-i e sherben vete frontend-in e ndertuar, keshtu e gjithe aplikacioni punon ne `http://localhost:5000`.

```
cd frontend && npm install && npm run build
cd ../backend && npm install && npm start
```

Variablat e ambientit (`backend/.env`):

| Variabla | Pershkrimi |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` | lidhja me MySQL |
| `JWT_SECRET` | **e detyrueshme**, te pakten 16 karaktere, e rastesishme |
| `PORT` | porta e serverit (parazgjedhja 5000) |
| `CORS_ORIGIN` | nevojitet vetem nese frontend-i sherbehet nga nje domen tjeter |
| `DB_SSL=true` | lidhje e koduar me databazen ne cloud (TiDB Cloud e kerkon) |
| `TRUST_PROXY=1` | vendose kur serveri eshte pas proxy-t (Render, Nginx), qe kufizimi i login-it te shohe IP-ne e vertete |
| `BCRYPT_ROUNDS`, `JWT_EXPIRES_IN` | opsionale (10 dhe 8h) |

## Testimi

Testet automatike kontrollojne API-n e vertete mbi databaze MySQL (krijojne biznese testuese te perkohshme dhe i fshijne ne fund):

```
cd backend
npm test
```

Mbulojne: autentikimin, validimin e inputit, autorizimin sipas roleve, izolimin mes bizneseve, faturat, rrogat dhe bonuset, kryefaqen, mbrojtjen nga brute force dhe sherbimin e frontend-it.
Pas `npm test` nuk mbeten te dhena testuese ne databaze.

## Siguria dhe konfigurimi

| Kontrolli | Si trajtohet |
|---|---|
| Fjalekalimet | ruhen vetem si hash bcrypt; nuk kthehen kurre nga API-ja |
| Secrets | `JWT_SECRET` dhe fjalekalimi i databazes jane ne `.env` (ne `.gitignore`); serveri nuk niset pa `JWT_SECRET` |
| Validimi i inputit | backend-i validon tipin, gjatesine, shumen dhe daten (jo vetem frontend-i) |
| SQL injection | te gjitha query-t perdorin parametra (prepared statements) |
| Autorizimi | ne backend: `verifyToken` dhe `checkRole`; roli lexohet nga databaza ne cdo kerkese |
| Izolimi mes bizneseve | cdo query filtrohet me `business_id` te perdoruesit te kycur |
| Brute force | pas 8 provave te gabuara per IP + email, login-i kthen 429 per 15 minuta |
| Header-a | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`; nuk zbulohet "Express" |
| Gabimet | formati i njejte JSON, pa stack trace; detajet mbeten ne server |
| Varesite | `npm audit` pa dobesi (backend dhe frontend) |

Kufizime te njohura: token-i ruhet ne `localStorage` (cookie `httpOnly` do te ishte me i sigurt); kufizimi i login-it ruhet ne memorie, per nje server te vetem.

## Deployment

**URL publike (beta): https://financa-xcb4.onrender.com**

Aplikacioni ekzekutohet si **nje sherbim i vetem** Node.js (backend + frontend i ndertuar) ne Render, me databaze MySQL-compatible ne TiDB Cloud (plan falas). Shenim: sherbimi falas fle pas pak minutash pa perdorim, ndaj hapja e pare mund te zgjase rreth 50 sekonda.

Si u vendos (te dyja sherbimet kane plan falas):

1. **Databaza (TiDB Cloud, plani Starter).** Krijo nje cluster. Ne "SQL Editor" zgjidh databazen `test` dhe ekzekuto skedaret `backend/database/tidb/` me radhe, nje nga nje: `hapi1.sql`, pastaj `tabela1_users.sql` deri `tabela6_salary_payments.sql`. (TiDB nuk i krijon dot tabelat me lidhje kur dergohen te gjitha njeheresh.) Nga "Connect" merr host, port, user dhe password.
2. **Serveri (Render, Web Service nga ky repository).**
   - Build: `cd frontend && npm install && npm run build && cd ../backend && npm install`
   - Start: `cd backend && npm start`
   - Variablat: `DB_HOST`, `DB_PORT=4000`, `DB_USER`, `DB_PASS`, `DB_NAME=test`, `DB_SSL=true`, `TRUST_PROXY=1` dhe `JWT_SECRET` (varg i rastesishem, i gjate).
3. Hape URL-n e dhene dhe regjistro biznesin e pare nga faqja "Regjistrohu".

Fjalekalimi i databazes dhe `JWT_SECRET` jane vetem te variablat e Render-it, jo ne repository.

## Endpoint-et (permbledhje)

| Metoda | Rruga | Qasja |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | publik (login me kufizim provash) |
| GET | `/api/auth/me` | i kycur |
| GET, POST | `/api/users` | pronar |
| GET, POST | `/api/categories` | GET: te gjithe; POST: pronar, kontabilist |
| GET, POST | `/api/transactions` | te gjithe (punonjesi vetem shitje te veta) |
| GET | `/api/transactions/summary`, `/api/transactions/:id` | te gjithe (punonjesi vetem te vetat) |
| PATCH | `/api/transactions/:id` | pronar, kontabilist |
| DELETE | `/api/transactions/:id` | pronar |
| GET, POST, PATCH | `/api/clients`, `/api/clients/:id` | pronar, kontabilist |
| DELETE | `/api/clients/:id` | pronar |
| GET, POST | `/api/invoices`, `/api/invoices/:id` | pronar, kontabilist |
| PATCH | `/api/invoices/:id/pay` | pronar, kontabilist |
| DELETE | `/api/invoices/:id` | pronar |
| GET | `/api/dashboard` | te gjithe (punonjesi vetem te dhenat e veta) |
| GET, POST | `/api/payroll` | pronar, kontabilist |
| DELETE | `/api/payroll/:id` | pronar |

Kerkesat e mbrojtura duan `Authorization: Bearer <token>`. Koleksioni per Postman: `backend/docs/finance-api.postman_collection.json`.

## Statusi

- [x] Raporti 1: analiza, kerkesat, arkitektura, ER diagrami
- [x] Raporti 2: databaza, backend-i dhe API (autentikim, role, kategori, transaksione)
- [x] Raporti 3: faturat, klientet, dashboard-i, frontend-i, rrogat
- [x] Raporti 4: teste automatike, siguria dhe udhezimet e ekzekutimit
- [x] Deployment publik (Render + TiDB Cloud) dhe eksporti ne PDF (butoni Printo / PDF)
- [ ] Para finales: dokumentacioni final, token ne cookie httpOnly
