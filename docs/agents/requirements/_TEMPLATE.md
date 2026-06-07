---
project: <project-slug>
mode: SCRATCH
status: REQ_DRAFT      # REQ_DRAFT | REQ_APPROVED
owner: project-manager
updated: <YYYY-MM-DD>
---

# <Product> — Requirements Specification

## 1. Product overview
One paragraph describing what's being built and the core problem it solves.

- **Target users:**
- **Core value proposition:**

## 2. Users & roles
| Role | What they can do |
| ---- | ---------------- |
|      |                  |

## 3. User flows
For each flow, list steps and failure paths.

### 3.1 <Flow name>
1. ...
2. ...

**Edges / failures:**
- ...

## 4. Data models (logical — DB schema comes from the architecture spec)
| Entity | Key fields | Relationships |
| ------ | ---------- | ------------- |
|        |            |               |

## 5. Platform targets & languages
- **Platforms:** web / iOS / Android / desktop / API
- **Frontend language & framework:**
- **Backend language & framework:**
- **Mobile language & framework:**
- **Target UI languages:** English / Urdu / Arabic / French / etc.
  (e.g. `en, ur, fr`) — this drives the architect's localisation strategy,
  including RTL support and font picks for non-Latin scripts.

## 6. Backend services & integrations
| Capability | Choice | Notes |
| ---------- | ------ | ----- |
| Database   |        |       |
| Auth       |        |       |
| Storage    |        |       |
| Payments   |        |       |
| Email      |        |       |
| SMS / Push |        |       |
| Analytics  |        |       |
| CDN        |        |       |
| Hosting    |        |       |
| Other      |        |       |

**Third-party integrations:**
- ...

## 7. Non-functional requirements
- **Scale (year 1):** users, peak RPS, data size
- **Latency targets:** p50 / p95
- **Uptime:**
- **Compliance:** GDPR / HIPAA / PCI / none
- **Security baseline:**
- **Observability:** logging, metrics, error tracking
- **Complexity tier:** MVP | production | enterprise

## 8. Out of scope
- ...

## 9. Open questions
- ...

## 10. Approval
Approved by Waseem on <YYYY-MM-DD>.
