module.exports = {
  apps: [
    {
      name: 'web3-tx-manager',
      script: 'dist/src/main.js',
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
        DATABASE_URL:
          'postgresql://txadmin:txadmin_secret@localhost:5432/web3_tx_manager?schema=public',
      },
      watch: false,
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '512M',
    },
  ],
};
