module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "This dependency is part of a circular relationship.",
      from: {
        pathNot: [
          "^frontend/src/mocks/",
          "^backend/src/lib/search/(lexical|name-matcher)\\.ts$",
        ],
      },
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "\\\\.(test|spec)\\\\.(ts|tsx)$" },
    reporterOptions: { dot: { collapsePattern: "node_modules/[^/]+" } },
  },
};
