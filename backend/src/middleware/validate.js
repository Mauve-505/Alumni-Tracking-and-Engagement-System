// Validates a request part against a Zod schema without replacing the
// original data, so existing controller behaviour is preserved.
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (result.success) return next();

    const fields = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    const first = fields[0];
    return res.status(400).json({
      error: first ? `${first.field || 'request'}: ${first.message}` : 'Invalid request',
      fields,
    });
  };
}

module.exports = { validate };
