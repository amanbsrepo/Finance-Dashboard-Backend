/**
 * Collects the parts of a query that depend on the request.
 * Values only ever travel as $1, $2, ... parameters. Column names must come from our own code.
 */
class SqlParams {
  constructor() {
    this.values = [];
  }

  /** Adds a value and returns its placeholder. */
  add(value) {
    this.values.push(value);
    return `$${this.values.length}`;
  }

  /** Builds "column = $n, ..." for the listed columns that have a value. */
  assignments(columns, fields) {
    return columns
      .filter((column) => fields[column] !== undefined)
      .map((column) => `${column} = ${this.add(fields[column])}`);
  }
}

const paginate = (rows, total, page, limit) => ({
  data: rows,
  pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
});

module.exports = { SqlParams, paginate };
