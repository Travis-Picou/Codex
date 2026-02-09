/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts'],
  moduleNameMapper: {
    '^@core/(.*)$': '<rootDir>/src/core/$1',
    '^@ingestion/(.*)$': '<rootDir>/src/ingestion/$1',
    '^@digitization/(.*)$': '<rootDir>/src/digitization/$1',
    '^@intelligence/(.*)$': '<rootDir>/src/intelligence/$1',
    '^@project/(.*)$': '<rootDir>/src/project/$1',
    '^@iot/(.*)$': '<rootDir>/src/iot/$1',
    '^@metrics/(.*)$': '<rootDir>/src/metrics/$1',
  },
};
