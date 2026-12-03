import { apiFetch } from "@/services/api";
import {
  NONGTRAI_API_PATHS,
  type ApiError,
  type ApiResponse,
  type CommandResult,
  type FlushResult,
  type GardenCommand,
  type GardenState,
  type HerbAndTeaCatalog,
  type HerbGardenGateway,
} from "./contracts/nongtrai.contracts";

type ServerEnvelope<T> = { ok: true; data: T; requestId?: string };

function requestId() {
  return `garden-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function failure(message: string): ApiResponse<never> {
  const error: ApiError = {
    code: "SERVER_ERROR",
    message,
    retryable: true,
    requestId: requestId(),
  };
  return { ok: false, error };
}

async function get<T>(endpoint: string): Promise<ApiResponse<T>> {
  try {
    const response = await apiFetch<ServerEnvelope<T>>(endpoint);
    return response?.ok && response.data !== undefined
      ? { ok: true, requestId: response.requestId ?? requestId(), data: response.data }
      : failure("Dữ liệu khu vườn không hợp lệ.");
  } catch {
    return failure("Không thể kết nối khu vườn. Hãy thử lại.");
  }
}

async function post<T>(endpoint: string, body: unknown): Promise<ApiResponse<T>> {
  try {
    const response = await apiFetch<ServerEnvelope<T>>(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return response?.ok && response.data !== undefined
      ? { ok: true, requestId: response.requestId ?? requestId(), data: response.data }
      : failure("Phản hồi khu vườn không hợp lệ.");
  } catch {
    return failure("Thao tác chưa được đồng bộ. Hãy kiểm tra mạng và thử lại.");
  }
}

export const herbGardenGateway: HerbGardenGateway = {
  getState() {
    return get<GardenState>(NONGTRAI_API_PATHS.garden);
  },
  getCatalog() {
    return get<HerbAndTeaCatalog>(NONGTRAI_API_PATHS.catalog);
  },
  execute(command: GardenCommand) {
    return post<CommandResult>(NONGTRAI_API_PATHS.gardenCommands, command);
  },
  async flushPending() {
    return {
      ok: true,
      requestId: requestId(),
      data: { accepted: [], rejected: [], remaining: 0 } satisfies FlushResult,
    };
  },
};
