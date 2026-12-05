/** Configuración de Jest */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  // Archivos que cuentan para el reporte de cobertura
  collectCoverageFrom: [
    'src/**/*.js',
    'scripts/dora/calculos.js',
    'scripts/dora/reporte.js',
    '!src/server.js',
  ],
  coverageReporters: ['text', 'text-summary', 'html', 'lcov'],
  clearMocks: true,
};
