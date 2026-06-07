export interface ISmsProvider {
  send(to: string, body: string): Promise<{ id: string }>;
}
