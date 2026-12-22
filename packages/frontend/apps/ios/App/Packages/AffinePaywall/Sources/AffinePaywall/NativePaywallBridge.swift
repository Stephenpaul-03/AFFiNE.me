import Foundation
import SwiftUI
import WebKit

public enum NativePaywallPlanKind: String, CaseIterable, Sendable {
  case lite
  case pro
  case ai
}

public struct NativePaywallPriceInfo: Equatable, Sendable {
  public let value: String
  public let suffix: String

  public init(value: String, suffix: String) {
    self.value = value
    self.suffix = suffix
  }
}

@MainActor
public final class NativePaywallBridge: ObservableObject {
  @Published public private(set) var isLoading = false
  @Published public private(set) var isProcessing = false
  @Published public private(set) var priceInfoByPlan: [NativePaywallPlanKind: NativePaywallPriceInfo]
  @Published public private(set) var selectedPlan: NativePaywallPlanKind
  @Published public var errorMessage: String?

  private weak var associatedWebContext: WKWebView?

  public init(initialPlan: NativePaywallPlanKind = .pro) {
    selectedPlan = initialPlan
    priceInfoByPlan = [:]
  }

  public func bind(webView: WKWebView?) {
    associatedWebContext = webView
  }

  public func selectPlan(_ plan: NativePaywallPlanKind) {
    selectedPlan = plan
  }

  public var isReady: Bool {
    false
  }

  public func priceInfo(for plan: NativePaywallPlanKind) -> NativePaywallPriceInfo? {
    priceInfoByPlan[plan]
  }

  public func prepare() async throws { throw URLError(.unsupportedURL) }
  public func purchaseSelectedPlan() async throws -> Bool { false }
  public func restorePurchases() async throws { throw URLError(.unsupportedURL) }
}
