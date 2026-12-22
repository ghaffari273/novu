import { FarazSmsProvider } from '@novu/providers';
import { ChannelTypeEnum, ICredentials, SmsProviderIdEnum } from '@novu/shared';
import { BaseSmsHandler } from './base.handler';

export class FarazSmsHandler extends BaseSmsHandler {
  constructor() {
    super(SmsProviderIdEnum.FarazSms, ChannelTypeEnum.SMS);
  }

  buildProvider(credentials: ICredentials) {
    if (!credentials.apiKey || !credentials.from) {
      throw Error('Invalid credentials');
    }

    this.provider = new FarazSmsProvider({
      apiKey: credentials.apiKey,
      from: credentials.from,
      baseUrl: credentials.baseUrl,
    });
  }
}
