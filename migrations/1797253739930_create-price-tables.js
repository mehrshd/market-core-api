/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
    pgm.createTable('asset_price_sources', {
        id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
        asset_id: { type: 'uuid', notNull: true, references: 'assets', onDelete: 'CASCADE' },
        provider: { type: 'varchar(30)', notNull: true },
        provider_symbol: { type: 'varchar(40)', notNull: true },
        quote_currency: { type: 'varchar(20)', notNull: true },
        is_active: { type: 'boolean', notNull: true, default: true },
        created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
        updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    });

    pgm.addConstraint('asset_price_sources', 'asset_price_sources_asset_provider_key', {
        unique: ['asset_id', 'provider'],
    });
    pgm.addConstraint('asset_price_sources', 'asset_price_sources_provider_symbol_key', {
        unique: ['provider', 'provider_symbol'],
    });

    pgm.createTable('asset_prices_latest', {
        asset_id: { type: 'uuid', primaryKey: true, references: 'assets', onDelete: 'CASCADE' },
        price: { type: 'numeric(38,18)', notNull: true, check: 'price > 0' },
        provider: { type: 'varchar(30)', notNull: true },
        fetched_at: { type: 'timestamptz', notNull: true },
        updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
    pgm.dropTable('asset_prices_latest');
    pgm.dropTable('asset_price_sources');
};
