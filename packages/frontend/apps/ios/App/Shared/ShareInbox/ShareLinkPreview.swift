import Foundation
import ImageIO
import UIKit

struct ShareLinkPreview: Decodable, Equatable {
  struct Author: Decodable, Equatable {
    var name: String
    var handle: String?
    var avatar: String?
  }

  struct Transcript: Decodable, Equatable {
    struct Segment: Decodable, Equatable {
      var text: String
      var startSeconds: Double?
      var durationSeconds: Double?
      var speaker: String?
    }

    struct Chapter: Decodable, Equatable {
      var title: String
      var startSeconds: Double
    }

    var language: String?
    var segments: [Segment]
    var chapters: [Chapter]?
    var truncated: Bool?
  }

  var url: String
  var title: String?
  var siteName: String?
  var description: String?
  var images: [String]?
  var favicons: [String]?
  var mediaType: String?
  var provider: String?
  var author: Author?
  var publishedAt: String?
  var durationSeconds: Double?
  var transcript: Transcript?

  private enum CodingKeys: String, CodingKey {
    case url, title, siteName, description, images, favicons, mediaType, provider
    case author, publishedAt, durationSeconds, transcript
  }

  init(from decoder: Decoder) throws {
    let values = try decoder.container(keyedBy: CodingKeys.self)
    let rawURL = try values.decode(String.self, forKey: .url)
    guard let normalized = ShareInboxSafety.normalizedWebURL(rawURL) else {
      throw DecodingError.dataCorruptedError(forKey: .url, in: values, debugDescription: "Invalid preview URL")
    }
    url = normalized
    func text(_ key: CodingKeys, limit: Int) -> String? {
      guard let value = try? values.decode(String.self, forKey: key),
            let text = SharePayloadBuilder.nonEmpty(value) else { return nil }
      return String(text.prefix(limit))
    }
    title = text(.title, limit: 120)
    siteName = text(.siteName, limit: 80)
    description = text(.description, limit: 500)
    mediaType = text(.mediaType, limit: 80)
    provider = text(.provider, limit: 80)
    publishedAt = text(.publishedAt, limit: 80)
    images = (try? values.decode([String].self, forKey: .images))?
      .compactMap(ShareInboxSafety.normalizedWebURL).prefix(1).map { $0 }
    favicons = (try? values.decode([String].self, forKey: .favicons))?
      .compactMap(ShareInboxSafety.normalizedWebURL).prefix(1).map { $0 }
    author = try? values.decode(Author.self, forKey: .author)
    if let name = author?.name { author?.name = String(name.prefix(80)) }
    durationSeconds = try? values.decode(Double.self, forKey: .durationSeconds)
    if let duration = durationSeconds, !duration.isFinite || duration < 0 { durationSeconds = nil }
    if let source = try? values.decode(Transcript.self, forKey: .transcript), let excerpt = source.previewText {
      transcript = Transcript(language: source.language, segments: [Transcript.Segment(text: excerpt)], chapters: nil, truncated: nil)
    }
  }
}

extension ShareLinkPreview.Transcript {
  var previewText: String? {
    var text = ""
    for segment in segments {
      let part = String(segment.text.prefix(241)).split(whereSeparator: \.isWhitespace).joined(separator: " ")
      if part.isEmpty { continue }
      if !text.isEmpty { text += " " }
      text += part
      if text.count > 240 { return String(text.prefix(240)) + "…" }
    }
    return text.isEmpty ? nil : text
  }
}

enum ShareLinkPreviewState: Equatable {
  case idle
  case loading
  case loaded(ShareLinkPreview)
  case failed
}

struct ShareLinkPreviewClient {
  init(session: URLSession? = nil, appVersion: String? = nil) {}
  func fetch(url: String) async throws -> ShareLinkPreview { throw URLError(.notConnectedToInternet) }
  func fetchImage(url value: String) async throws -> UIImage { throw URLError(.notConnectedToInternet) }
  func fetchImageIfPresent(url: String?) async -> UIImage? { nil }
}
