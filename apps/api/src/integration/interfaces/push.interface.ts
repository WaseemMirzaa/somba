export interface IPushProvider {
  send(token: string, title: string, body: string, data?: object): Promise<{ id: string }>;
}
