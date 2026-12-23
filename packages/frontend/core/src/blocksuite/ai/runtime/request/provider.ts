import type { AIRequestRuntime } from './service';

let currentRequestService: AIRequestRuntime | null = null;

export function setAIRequestService(service: AIRequestRuntime | null) {
  currentRequestService = service;
}

export function getAIRequestService() {
  if (!currentRequestService) {
    throw new Error('AIRequestService is not initialized');
  }
  return currentRequestService;
}

export function usesLocalAIRequest() {
  return currentRequestService?.local === true;
}

export function hasAIRequestService() {
  return !!currentRequestService;
}
