const js = require('@eslint/js');
const globals = require('globals');
const prettier = require('eslint-config-prettier');

module.exports = [
  { ignores: ['node_modules/', 'coverage/'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['tests/**/*.js'],
    languageOptions: { globals: { ...globals.jest } },
  },
    {
    // Dependency rule: the domain layer stays pure (no framework, no ORM, no infrastructure lib)
    files: ['src/*/domain/**/*.js', 'src/shared/domainError.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.name='require'][arguments.0.value=/^(fastify|@fastify\\u002F|@prisma\\u002F|prisma|nodemailer)/]",
          message: 'domain/ must not depend on Fastify, Prisma or infrastructure libraries.',
        },
        {
          selector:
            "CallExpression[callee.name='require'][arguments.0.value=/\\u002F(application|infrastructure|http)\\u002F/]",
          message: 'domain/ must not import outer layers (application, infrastructure, http).',
        },
      ],
    },
  },
  prettier,
];
