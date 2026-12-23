import type {
  CreateCheckoutSessionInput,
  SubscriptionRecurring,
} from '@affine/graphql';
import type { SubscriptionPlan } from '@affine/graphql';
import { Store } from '@toeverything/infra';

import type { SubscriptionType } from '../entities/subscription';

export class SubscriptionStore extends Store {
  async fetchSubscriptions(_abortSignal?: AbortSignal): Promise<{ userId: string; subscriptions: SubscriptionType[] }> {
    throw new Error('Subscription service removed.');
  }

  async fetchWorkspaceSubscriptions(_workspaceId: string, _abortSignal?: AbortSignal): Promise<{ workspaceId: string | undefined; subscription: SubscriptionType | null }> {
    throw new Error('Subscription service removed.');
  }

  async mutateResumeSubscription(_idempotencyKey: string, _plan?: SubscriptionPlan, _abortSignal?: AbortSignal, _workspaceId?: string): Promise<never> {
    throw new Error('Subscription service removed.');
  }

  async mutateCancelSubscription(_idempotencyKey: string, _plan?: SubscriptionPlan, _abortSignal?: AbortSignal, _workspaceId?: string): Promise<never> {
    throw new Error('Subscription service removed.');
  }

  getCachedSubscriptions(_userId: string): SubscriptionType[] | undefined {
    return undefined;
  }

  setCachedSubscriptions(_userId: string, _subscriptions: SubscriptionType[]) {}

  getCachedWorkspaceSubscription(_workspaceId: string): SubscriptionType | undefined {
    return undefined;
  }

  setCachedWorkspaceSubscription(_workspaceId: string, _subscription: SubscriptionType) {}

  async setSubscriptionRecurring(_idempotencyKey: string, _recurring: SubscriptionRecurring, _plan?: SubscriptionPlan, _workspaceId?: string): Promise<never> {
    throw new Error('Subscription service removed.');
  }

  async createCheckoutSession(_input: CreateCheckoutSessionInput): Promise<string> {
    throw new Error('Checkout is not supported.');
  }

  async fetchSubscriptionPrices(_abortSignal?: AbortSignal): Promise<import('@affine/graphql').PricesQuery['prices']> {
    throw new Error('Subscription service removed.');
  }
}
