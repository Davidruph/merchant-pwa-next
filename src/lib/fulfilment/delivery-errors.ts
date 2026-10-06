const messages = new Map<string, string>([
  ['Operations must approve credit or verify payment before dispatch', 'Delivery cannot start yet. For cash on delivery, ask operations to allow delivery before payment in Fulfilment → Dispatch. For prepaid orders, ask operations to verify payment. Then refresh assignments and try again.'],
  ['Delivery changed; refresh', 'This delivery has changed or was cancelled. Refresh assignments before trying again.'],
  ['Unauthorized', 'You no longer have access to update this delivery. Refresh assignments and contact operations if it is still missing.'],
  ['Invalid delivery transition', 'This update is not available for the current delivery status. Refresh assignments and choose an available update.'],
  ['A reason is required', 'Enter a reason of at least 3 characters for this delivery update.'],
  ['Enter COD collected in kobo', 'Enter the actual cash you received, including 0 if you received none.'],
  ['Only delivered COD can report collection', 'Cash can only be reported when marking a cash-on-delivery order delivered. Refresh assignments and check the selected update.'],
]);

export function deliveryError(error: {code?: string; message: string}): string {
  // Only expose known business-rule failures, never raw database errors.
  if (error.code === 'P0001') {
    const message = messages.get(error.message);
    if (message) return message;
  }
  return 'Could not save the delivery update. Refresh assignments and try again. If it still fails, contact operations.';
}
