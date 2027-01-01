![Market Core](./src/modules/assets/market-core-header.svg)

![NestJS](https://img.shields.io/badge/NestJS-TypeScript-ea2845?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169e1?style=flat-square)
![DBoot](https://img.shields.io/badge/DBoot-Database%20Package-black?style=flat-square)
![Status](https://img.shields.io/badge/Stage-Prototype-gray?style=flat-square)

---

## About

Market Core is a backend project for collecting and managing cryptocurrency market data.

It connects to Binance, synchronizes trading pairs and prices, and stores asset and price information in PostgreSQL.

## Features

- Asset management
- Binance market-data integration
- Market catalog synchronization
- Periodic price synchronization
- PostgreSQL persistence
- Protected synchronization endpoints

## Stack

- **NestJS** · TypeScript
- **PostgreSQL**
- **[DBoot](https://github.com/mehrshd/dboot)** · My database package, used for database initialization and connection management.
- **Binance API**
- **Vitest**

## Setup

```bash
git clone https://github.com/YOUR_USERNAME/market-core-api.git
cd market-core-api
npm install
```

Configure your `.env` file, create the PostgreSQL database, and run the migrations.

Start the development server:

```bash
npm run start:dev
```

## Structure

```text
src/
├── assets/
├── market-data/
│   └── providers/
│       └── binance/
├── infrastructure/
│   └── database/
├── app.module.ts
└── main.ts
```

---

**Market Core** · Initial Prototype
