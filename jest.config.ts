import type { Config } from 'jest'

/**
 * Jest configuration for the kinetic-admin project.
 *
 * Uses ts-jest to transpile TypeScript test files.
 * A dedicated tsconfig.test.json overrides Next.js-specific settings
 * (module: esnext, moduleResolution: bundler) so ts-jest can emit CJS.
 */
const config: Config = {
  testEnvironment: 'node',
  transform: {
    // Use ts-jest for all .ts / .tsx files, pointing at the test-only tsconfig
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.test.json' }],
  },
  moduleNameMapper: {
    // Resolve Next.js-style @/ path alias to the project root
    '^@/(.*)$': '<rootDir>/$1',
  },
  // Only scan the tests/ directory for test files
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
}

export default config
