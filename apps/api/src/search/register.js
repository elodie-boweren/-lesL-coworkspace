const { createGlobalSearch } = require('./application/globalSearch');

function registerSearch(app) {
  app.decorate('search', {
    globalSearch: createGlobalSearch({
      listSpaces: (args) => app.catalog.listSpaces(args),
      listMyBookings: (args) => app.booking.listMyBookings(args),
    }),
  });
}

module.exports = { registerSearch };
