/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  testMatch: [
    '<rootDir>/src/**/*.e2e.test.js',
    '<rootDir>/src/**/*.test.js',
    '<rootDir>/src/**/*.spec.js',
  ],
};