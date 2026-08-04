/**
 * Compatibility route for the callback URL currently emitted by core-server.
 * The canonical verifier preserves the callback's investmentOrderId and hands
 * status authority back to the mandate screen.
 */
export { default } from './mandate/verify';
