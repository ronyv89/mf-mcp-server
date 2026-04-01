export class MfMcpError extends Error {
  constructor(
    message: string,
    public code: string,
    public context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'MfMcpError';
  }
}

export class ValidationError extends MfMcpError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', context);
    this.name = 'ValidationError';
  }
}

export class DataNotFoundError extends MfMcpError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'DATA_NOT_FOUND', context);
    this.name = 'DataNotFoundError';
  }
}

export class ProviderError extends MfMcpError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'PROVIDER_ERROR', context);
    this.name = 'ProviderError';
  }
}

export class InsufficientDataError extends MfMcpError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, 'INSUFFICIENT_DATA', context);
    this.name = 'InsufficientDataError';
  }
}

export function formatMcpError(error: Error): {
  code: string;
  message: string;
  details?: Record<string, unknown>;
} {
  if (error instanceof MfMcpError) {
    return {
      code: error.code,
      message: error.message,
      details: error.context
    };
  }

  return {
    code: 'INTERNAL_ERROR',
    message: error.message || 'An unexpected error occurred'
  };
}

export function safeExecute<T>(
  operation: () => Promise<T>,
  errorMessage: string = 'Operation failed'
): Promise<T> {
  return operation().catch(error => {
    if (error instanceof MfMcpError) {
      throw error;
    }
    throw new MfMcpError(errorMessage, 'EXECUTION_ERROR', { originalError: error.message });
  });
}