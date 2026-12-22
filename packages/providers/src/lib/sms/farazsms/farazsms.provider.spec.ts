import axios from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FarazSmsProvider } from './farazsms.provider';

vi.mock('axios');

describe('FarazSmsProvider', () => {
  const mockConfig = {
    apiKey: 'test-api-key',
    from: '3000505',
  };

  const mockSuccessResponse = {
    status: 201,
    data: {
      status: 'success',
      data: 12345,
      messages: null,
    },
  };

  let provider: FarazSmsProvider;

  beforeEach(() => {
    vi.mocked(axios.create).mockReturnValue({ post: axios.post } as never);
    provider = new FarazSmsProvider(mockConfig);
    vi.clearAllMocks();
    vi.mocked(axios.create).mockReturnValue({ post: axios.post } as never);
  });

  it('should POST a simple SMS to the default Faraz SMS endpoint with the Api-Key header', async () => {
    vi.mocked(axios.post).mockResolvedValue(mockSuccessResponse);

    const result = await provider.sendMessage({
      to: '09120000000',
      content: 'Hello from Faraz SMS',
    });

    expect(axios.post).toHaveBeenCalledWith(
      'https://api.iranpayamak.com/ws/v1/sms/simple',
      {
        line_number: '3000505',
        recipients: ['09120000000'],
        text: 'Hello from Faraz SMS',
        number_format: 'english',
      },
      expect.objectContaining({
        headers: expect.objectContaining({
          'Api-Key': 'test-api-key',
          'Content-Type': 'application/json',
          Accept: 'application/json',
        }),
      })
    );
    expect(result).toEqual({
      id: '12345',
      date: expect.any(String),
    });
  });

  it('should POST a pattern SMS when customData.patternCode is provided', async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 201,
      data: {
        status: 'success',
        data: { message_outbox_ids: [98765] },
        messages: null,
      },
    });

    const result = await provider.sendMessage({
      to: '09120000000',
      content: 'ignored for pattern send',
      customData: {
        patternCode: 'SJ3FgPrE0C',
        attributes: { code: '12345' },
      },
    });

    expect(axios.post).toHaveBeenCalledWith(
      'https://api.iranpayamak.com/ws/v1/sms/pattern',
      {
        code: 'SJ3FgPrE0C',
        recipient: '09120000000',
        attributes: { code: '12345' },
        line_number: '3000505',
        number_format: 'english',
      },
      expect.objectContaining({
        headers: expect.objectContaining({
          'Api-Key': 'test-api-key',
        }),
      })
    );
    expect(result.id).toEqual('98765');
  });

  it('should use options.from over the config default line number', async () => {
    vi.mocked(axios.post).mockResolvedValue(mockSuccessResponse);

    await provider.sendMessage({
      to: '09120000000',
      content: 'Hello',
      from: '90008361',
    });

    expect(axios.post).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ line_number: '90008361' }),
      expect.any(Object)
    );
  });

  it('should use the config from value when options.from is omitted', async () => {
    vi.mocked(axios.post).mockResolvedValue(mockSuccessResponse);

    await provider.sendMessage({
      to: '09120000000',
      content: 'Hello',
    });

    expect(axios.post).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ line_number: mockConfig.from }),
      expect.any(Object)
    );
  });

  it('should send requests to a custom baseUrl when configured', async () => {
    vi.mocked(axios.post).mockResolvedValue(mockSuccessResponse);
    provider = new FarazSmsProvider({
      ...mockConfig,
      baseUrl: 'https://sms.example.com/',
    });

    await provider.sendMessage({
      to: '09120000000',
      content: 'Hello',
    });

    expect(axios.post).toHaveBeenCalledWith(
      'https://sms.example.com/ws/v1/sms/simple',
      expect.any(Object),
      expect.any(Object)
    );
  });

  it('should extract the message id from data.id when present', async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 201,
      data: {
        status: 'success',
        data: { id: 'abc-1' },
        messages: null,
      },
    });

    const result = await provider.sendMessage({
      to: '09120000000',
      content: 'Hello',
    });

    expect(result.id).toEqual('abc-1');
  });

  it('should throw when the API returns a non-success status', async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 200,
      data: {
        status: 'error',
        data: null,
        messages: 'Invalid API key',
      },
    });

    await expect(
      provider.sendMessage({
        to: '09120000000',
        content: 'Hello',
      })
    ).rejects.toThrow('Invalid API key');
  });

  it('should throw when the API returns a non-2xx HTTP status', async () => {
    const axiosError = Object.assign(new Error('Request failed with status code 401'), {
      isAxiosError: true,
      response: {
        status: 401,
        data: {
          status: 'error',
          data: null,
          messages: 'Unauthorized',
        },
      },
    });
    vi.mocked(axios.isAxiosError).mockReturnValue(true);
    vi.mocked(axios.post).mockRejectedValue(axiosError);

    await expect(
      provider.sendMessage({
        to: '09120000000',
        content: 'Hello',
      })
    ).rejects.toThrow('Unauthorized');
  });
});
