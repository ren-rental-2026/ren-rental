/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function requireCollectionResponse(
  response,
  resource,
  { history = false } = {},
) {
  const pagination = response?.pagination;
  if (
    !Array.isArray(response?.data) ||
    !object(pagination) ||
    !Number.isInteger(pagination.total) ||
    pagination.total < 0 ||
    (pagination.totalPages !== undefined &&
      (!Number.isInteger(pagination.totalPages) ||
        pagination.totalPages < 0)) ||
    (history && !object(response.history))
  ) {
    throw new Error(`The ${resource} API returned an invalid response.`);
  }
  return response;
}

export function requireFinanceResponse(response, paginated = false) {
  if (
    !object(response?.data) ||
    !Array.isArray(response.data.transactions) ||
    (paginated &&
      (!object(response.pagination) ||
        !Number.isInteger(response.pagination.total) ||
        response.pagination.total < 0 ||
        (response.pagination.totalPages !== undefined &&
          (!Number.isInteger(response.pagination.totalPages) ||
            response.pagination.totalPages < 0))))
  ) {
    throw new Error("The finance API returned an invalid response.");
  }
  return response;
}
