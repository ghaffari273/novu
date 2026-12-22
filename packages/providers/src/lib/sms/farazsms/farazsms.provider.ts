import { SmsProviderIdEnum } from '@novu/shared';
import { ChannelTypeEnum, ISendMessageSuccessResponse, ISmsOptions, ISmsProvider } from '@novu/stateless';
import axios from 'axios';

import { BaseProvider, CasingEnum } from '../../../base.provider';
import { createProviderHttpClient } from '../../../utils/http';
import { resolveSafeProviderUrl } from '../../../utils/safe-provider-url';
import { WithPassthrough } from '../../../utils/types';

const DEFAULT_BASE_URL = 'https://api.iranpayamak.com';
const SIMPLE_SMS_PATH = '/ws/v1/sms/simple';
const PATTERN_SMS_PATH = '/ws/v1/sms/pattern';
const NUMBER_FORMAT = 'english';

interface IFarazSmsResponse {
  status?: string;
  data?: unknown;
  messages?: unknown;
}

export class FarazSmsProvider extends BaseProvider implements ISmsProvider {
  id = SmsProviderIdEnum.FarazSms;
  channelType = ChannelTypeEnum.SMS as ChannelTypeEnum.SMS;
  protected casing = CasingEnum.SNAKE_CASE;
  private readonly httpClient = createProviderHttpClient();

  constructor(
    private config: {
      apiKey?: string;
      from?: string;
      baseUrl?: string;
    }
  ) {
    super();
  }

  async sendMessage(
    options: ISmsOptions,
    bridgeProviderData: WithPassthrough<Record<string, unknown>> = {}
  ): Promise<ISendMessageSuccessResponse> {
    const from = options.from || this.config.from;
    const patternCode = options.customData?.patternCode;
    const isPatternSend = typeof patternCode === 'string' && patternCode.length > 0;
    const payload = isPatternSend
      ? {
          code: patternCode,
          recipient: options.to,
          attributes: options.customData?.attributes ?? {},
          line_number: from,
          number_format: NUMBER_FORMAT,
        }
      : {
          line_number: from,
          recipients: [options.to],
          text: options.content,
          number_format: NUMBER_FORMAT,
        };

    const transformed = this.transform(bridgeProviderData, payload);
    const url = this.buildUrl(isPatternSend ? PATTERN_SMS_PATH : SIMPLE_SMS_PATH);

    try {
      const response = await this.httpClient.post<IFarazSmsResponse>(url, transformed.body, {
        headers: {
          'Api-Key': this.config.apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...transformed.headers,
        },
      });

      this.assertSuccessResponse(response.status, response.data);

      return {
        id: this.extractMessageId(response.data),
        date: new Date().toISOString(),
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const body = error.response?.data as IFarazSmsResponse | undefined;
        this.assertSuccessResponse(status, body);
        throw new Error(`Faraz SMS request failed: ${error.message}`);
      }

      throw error;
    }
  }

  private buildUrl(path: string): string {
    const baseUrl = (this.config.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');

    return resolveSafeProviderUrl(`${baseUrl}${path}`, {
      blockedPrefix: 'Faraz SMS base URL blocked',
    });
  }

  private assertSuccessResponse(httpStatus: number | undefined, body: IFarazSmsResponse | undefined): void {
    const isHttpError = typeof httpStatus === 'number' && (httpStatus < 200 || httpStatus >= 300);
    const isApiError = typeof body?.status === 'string' && body.status !== 'success';

    if (isHttpError || isApiError) {
      throw new Error(`Faraz SMS request failed: ${this.formatErrorMessage(body, httpStatus)}`);
    }
  }

  private extractMessageId(body: IFarazSmsResponse | undefined): string {
    const data = body?.data as
      | {
          message_outbox_ids?: Array<string | number>;
          id?: string | number;
        }
      | string
      | number
      | undefined;

    if (data && typeof data === 'object') {
      const outboxId = data.message_outbox_ids?.[0];
      if (outboxId != null) {
        return String(outboxId);
      }

      if (data.id != null) {
        return String(data.id);
      }
    }

    if (data != null) {
      return String(data);
    }

    return '';
  }

  private formatErrorMessage(body: IFarazSmsResponse | undefined, httpStatus: number | undefined): string {
    if (body?.messages != null) {
      return typeof body.messages === 'string' ? body.messages : JSON.stringify(body.messages);
    }

    if (body != null) {
      return JSON.stringify(body);
    }

    if (httpStatus != null) {
      return `HTTP ${httpStatus}`;
    }

    return 'Unknown error';
  }
}
