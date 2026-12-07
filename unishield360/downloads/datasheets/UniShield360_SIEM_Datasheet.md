# UniShield 360 SIEM
## Unified Security Information & Event Management

**See everything. Detect what matters. Respond with confidence.**

Release 2026.11 · Product Datasheet · Version 1.0

---

## Document control

| | |
|---|---|
| **Product** | UniShield 360 SIEM |
| **Product family** | UniShield 360 (U360) |
| **Document** | Product Datasheet |
| **Release** | 2026.11 |
| **Version** | 1.0 |
| **Audience** | Security leaders, SOC managers, security architects, MSSPs, compliance teams |
| **Classification** | Public |
| **Warranty** | Specifications are subject to change without notice |

---

## At a glance

| | |
|---|---|
| **Category** | Enterprise SIEM, UEBA, SOC operations, network operations, cloud posture, compliance |
| **Deployment** | Self-hosted, private cloud, managed service, MSSP/white-label, or hybrid |
| **Collection** | Endpoint agents, agentless syslog/API, NetFlow, SNMP, cloud/SaaS, WAF, files, vulnerability |
| **Detection** | Rules, correlation, behavioral analytics, machine learning, threat intelligence, AI-assisted analysis |
| **Operations** | Search, dashboards, incident management, alerting, ticketing, SOAR, triage reports |
| **Visibility** | SOC, NOC, NetFlow, CSPM, compliance, asset intelligence, attack map |
| **Compliance** | PCI DSS, HIPAA, GDPR, TSC, NIST 800-53, CIS Benchmark, MITRE ATT&CK |
| **Identity** | Role-based access control, authenticator-app MFA, audit logs, AI usage governance |
| **Integration** | REST API, webhooks, email, service-desk ticketing, WAF, SOAR, external data sources |
| **Scale** | Reference profiles from department to enterprise and MSSP |

---

## Why UniShield 360 SIEM

**One platform from telemetry to response.** UniShield 360 SIEM collects endpoint, network, identity, cloud, application, and security-tool telemetry; normalizes it; enriches it with asset, identity, geographic, and threat context; detects known and unknown behavior; and gives analysts a single workspace to investigate and respond. There is no patchwork of consoles for the core SOC workflow.

**Detection that combines rules, behavior, and intelligence.** Deterministic rules catch known patterns. Correlation rules catch multi-event sequences. Behavioral baselines catch first-seen and abnormal activity. Threat intelligence adds reputation and provenance. AI-assisted analysis explains what happened and what to do next. The result is fewer duplicate alerts and more actionable incidents.

**Analyst-first investigation.** Every incident carries the original events, normalized entities, risk contributions, threat-intelligence context, asset context, MITRE mapping, and a human-readable explanation. Analysts can pivot from an incident to raw events, process lineage, related identities, network flows, or the originating rule without losing context.

**Response that closes the loop.** SOAR playbooks turn detections into governed actions: notify the right people, open a ticket, block an IP at the edge or on the host, disable an account, shut a switch port, or restart a service. Destructive actions can require human approval, expire automatically, run for a bounded time, and be rolled back—with every step recorded in the audit trail.

**Built-in NOC and network visibility.** The same platform can operate network device health, SNMP telemetry, availability probes, NetFlow analytics, top talkers, traffic paths, and threat communications. NOC and NetFlow can be deployed alongside the SIEM or as a standalone module.

**Compliance-ready evidence.** PCI DSS, HIPAA, GDPR, TSC, NIST 800-53, CIS Benchmark, and MITRE ATT&CK views turn detection coverage, access control, file integrity, audit activity, and incident evidence into reviewable dashboards and exports.

**Operationally resilient.** Checkpointed ingestion, retry, dead-letter handling, replay, reconciliation, health watchdogs, backup and restore procedures, retention controls, and service/API monitors are part of the platform—not add-on scripts.

---

## Ideal for

- Enterprises that need a single SOC platform for endpoint, network, identity, cloud, and application telemetry.
- Regulated organizations that need evidence for PCI DSS, HIPAA, GDPR, TSC, NIST 800-53, and internal audit.
- SOC teams that need to reduce alert volume with correlation, behavioral analytics, and risk-based prioritization.
- MSSPs and white-label providers that need branded, per-customer deployments and a repeatable operating model.
- Organizations that want SIEM and NOC visibility from one vendor and one console.
- Cloud-heavy estates that need Microsoft 365, Microsoft Graph, AWS, GCP, GitHub, and container posture in the same workflow.
- Teams replacing disconnected log management, alerting, ticketing, and reporting tools with an integrated platform.

---

## Platform architecture

### Architecture at a glance

```text
                         ┌──────────────────────────────────────────────────────┐
                         │                UNISHIELD 360 SOC CONSOLE              │
                         │  Dashboards · Search · Incidents · Compliance · NOC   │
                         │  CSPM · WAF · Alert Manager · SOAR · Administration   │
                         └───────────────────────────┬──────────────────────────┘
                                                     │ HTTPS / REST API
                         ┌───────────────────────────▼──────────────────────────┐
                         │              DETECTION & ANALYTICS PLANE             │
                         │  Rules Engine · Correlation · UEBA/ML · AI Analysis   │
                         │  Threat Intelligence · Attack Map · Risk Scoring      │
                         └───────────────────────────┬──────────────────────────┘
                                                     │
                         ┌───────────────────────────▼──────────────────────────┐
                         │          NORMALIZATION & ENRICHMENT PLANE            │
                         │  Decoders · Schema Mapping · Entity Extraction        │
                         │  Asset Context · Identity · GeoIP · TI · Noise Filter │
                         └───────────────────────────┬──────────────────────────┘
                                                     │
                         ┌───────────────────────────▼──────────────────────────┐
                         │             COLLECTION & INGESTION PLANE             │
                         │  Agents · Syslog · APIs · NetFlow · SNMP · Files      │
                         │  Cloud/SaaS · WAF · Vulnerability · Identity          │
                         └───────────────────────────┬──────────────────────────┘
                                                     │
     ┌───────────────┬───────────────┬───────────────┼───────────────┬───────────────┐
     ▼               ▼               ▼               ▼               ▼
 Endpoints       Network          Cloud/SaaS      Applications     Identity
 Windows         Firewalls        Microsoft 365   WAF / APIs       Directory / IAM
 Linux           Routers          AWS / GCP       Web applications SaaS applications
 macOS           Switches         GitHub          Containers       PAM / directory
```

### Planes

| Plane | Components | Responsibility |
|---|---|---|
| **Collection plane** | Endpoint agents; syslog and API collectors; NetFlow, SNMP, and file collectors; cloud and WAF connectors | Acquire telemetry from endpoints, network, cloud, identity, applications, and security tools |
| **Ingestion and normalization plane** | Decoders; schema mapping; entity extraction; asset, identity, geo, DNS, and TI enrichment; noise filters | Turn heterogeneous raw logs into consistent, enriched, searchable events |
| **Detection and analytics plane** | Rules engine; correlation; UEBA/ML; risk scoring; threat intelligence; AI-assisted analysis; attack map | Detect known and unknown behavior, combine signals, and produce explainable incidents |
| **Experience plane** | SOC console; search; dashboards; incident management; NOC; CSPM; compliance; WAF console | Give analysts, engineers, and leadership a single operational view |
| **Response and automation plane** | Alert manager; email, webhook, ticketing; SOAR; active response | Route, notify, ticket, approve, contain, and close the loop |
| **Governance and operations plane** | RBAC; MFA; audit logs; AI usage; data sources; API/service/capacity monitors; appearance | Operate the platform securely, observably, and consistently |

### Event lifecycle

1. **Collect** — endpoint, network, identity, cloud, application, file, vulnerability, and security-tool telemetry enters the platform.
2. **Parse and normalize** — decoders and schema mapping produce a consistent event with normalized entities.
3. **Enrich** — asset, identity, geography, DNS, reputation, and threat-intelligence context is attached.
4. **Detect** — built-in and custom rules, correlation, behavioral baselines, and AI-assisted gap analysis evaluate the event.
5. **Correlate and score** — related signals are fused per entity and window; risk and severity are computed with explainable contributions.
6. **Prioritize** — incidents are ranked by severity, risk, asset criticality, and threat context; noise is suppressed.
7. **Investigate** — analysts pivot across raw events, process lineage, identities, flows, rules, and threat intelligence.
8. **Respond** — alerts are routed to email, webhook, or service desk; approved containment actions can block or isolate.
9. **Retain and evidence** — events, incidents, audit logs, reports, and compliance views are retained under configurable policies.

### Deployment models

| Model | Description | Best for |
|---|---|---|
| **Self-hosted** | Customer operates UniShield 360 SIEM on-premises or in a private cloud under its own controls. | Data sovereignty, regulated environments, fixed estates |
| **Managed SIEM** | UniShield 360 operates, tunes, monitors, and reports on the platform as a managed service. | Teams that need SOC outcomes without building a platform team |
| **MSSP / white-label** | Branded console, dedicated per-customer deployment, and a repeatable multi-customer operating model. | Managed security providers and multi-brand organizations |
| **Hybrid** | On-premises collection with cloud/SaaS connectors and optional managed components. | Distributed estates and cloud-heavy organizations |
| **Standalone NOC / NetFlow** | Network operations and flow analytics without the full SIEM. | Network teams that need device, availability, and flow visibility first |
| **Distributed** | Remote collectors and collectors close to data sources, with centralized analytics and storage. | Multi-site, branch-heavy, or high-volume estates |

### Reference sizing

| Profile | Agents | Sustained EPS | Reference platform | Typical storage |
|---|---:|---:|---|---|
| **Department** | Up to 50 | Up to 1,000 | 8 vCPU · 16 GB RAM | 500 GB |
| **Mid-market** | 50–500 | 1,000–5,000 | 16 vCPU · 32 GB RAM | 2 TB |
| **Enterprise** | 500–5,000 | 5,000–20,000 | 32 vCPU · 64 GB RAM | 10 TB |
| **Large / MSSP** | 5,000+ | 20,000+ | Clustered analytics and storage | Tiered / scale-out |

*Reference sizing is indicative. Final sizing depends on event mix, parsing complexity, retention, query concurrency, and enrichment policy; validate with a telemetry assessment before commitment.*

---

## Platform modules at a glance

| Module | Scope | Key outcomes |
|---|---|---|
| **SOC operations** | Overview, security events, incidents, ML incidents, process lineage, authentication, vulnerability, malware, FIM, devices | Triage, investigate, and respond from one workspace |
| **Detection engineering** | Rules, decoders, groups, asset rules, rule health, testing, AI detection gaps | Build, test, tune, version, and govern detections |
| **Search and analytics** | Raw event viewer, search, aggregations, saved searches, geo map, dashboards, visualizations | Hunt and explore every event and field |
| **UEBA and AI** | Entity baselines, behavioral analytics, risk scoring, incident fusion, evidence, feedback, AI analysis, triage reports | Reduce noise and prioritize real behavior |
| **Threat intelligence** | Central TI, multi-source feeds, block/detect tiers, lookup, GeoIP, DNS, local cache | Enrich, prioritize, and enforce with context |
| **NOC and network** | Asset inventory, infrastructure health, down-time monitoring, NetFlow, flows, threat communications | See network health, availability, and traffic |
| **Cloud and posture** | AWS, GCP, GitHub, Microsoft 365, Microsoft Graph, containers, CSPM overview | Monitor cloud and SaaS posture and activity |
| **Compliance** | PCI DSS, HIPAA, GDPR, TSC, NIST 800-53, CIS, MITRE ATT&CK | Map controls, monitor coverage, export evidence |
| **SOAR and response automation** | Playbooks, approval gates, firewall/endpoint/identity/network actions, ticketing, active response | Approve, contain, roll back, and close the loop |
| **Administration** | RBAC, MFA, audit, AI usage, data sources, API/service/capacity monitors, branding | Operate securely and observably |

---

## Feature matrix

**Legend:** ● Included · ◐ Optional module, integration, or deployment-dependent

### 01 · Collection and integrations

| Capability | What it delivers | |
|---|---|---|
| Endpoint telemetry | Cross-platform agents for servers and workstations; log, process, file, vulnerability, and security-event collection | ● |
| Agentless ingestion | Syslog over TCP, UDP, or TLS; API polling; and file-based collection for network devices, appliances, and custom sources | ● |
| Network flow | NetFlow v5/v9/IPFIX collection with flow enrichment, retention, and analytics | ◐ |
| SNMP | SNMP v1/v2c/v3 polling, trap receiver, device inventory, interface metrics, and hardware health | ◐ |
| Cloud and SaaS | Microsoft 365 audit, Microsoft Graph, AWS, GCP, and GitHub activity and posture telemetry | ◐ |
| Container workloads | Container image, runtime, and workload posture dashboards | ◐ |
| Security-tool integration | WAF, firewall, IDS/IPS, antivirus, and file-scanning events normalized into the platform | ● |
| Vulnerability telemetry | CVE findings, severity, affected assets, and exposure context | ● |
| Identity and authentication | Authentication success/failure, privilege changes, account lifecycle, and identity context | ● |
| Data source management | Multiple connections, index mappings, active-source switching, and connectivity testing | ● |
| Decoders | Built-in and custom decoders for structured, semi-structured, and unstructured formats | ● |
| Normalization | Canonical schema, field resolution, and entity extraction across heterogeneous sources | ● |
| Enrichment | Asset, identity, geography, threat-intelligence, DNS, and reputation context at ingest and alert time | ● |
| Noise reduction | Tunable filters, suppressions, and correlation-aware noise controls | ● |
| Reliability | Checkpointing, retry, dead-letter handling, replay, and reconciliation of missed events | ● |
| Retention and lifecycle | Configurable retention, daily indices, rollover, and index management | ● |
| Scale-out collection | Distributed collectors and buffered ingestion for remote sites and high-volume estates | ● |

### 02 · Search, analytics, and visibility

| Capability | What it delivers | |
|---|---|---|
| Raw event viewer | Explore raw and normalized events with time range, field filters, include/exclude, and surrounding-event context | ● |
| Query and search | Full-text and structured search across all sources with reusable saved queries | ● |
| Aggregations | Terms, date histograms, top values, and metric aggregations for investigations and dashboards | ● |
| Saved searches | Named, reusable searches with quick recall and sharing | ● |
| Threat hunting workspace | Saved queries, field exploration, entity pivots, and investigation context | ● |
| Geo map | Source and destination geography with attack and traffic context | ● |
| Custom dashboards | Reusable panels, layouts, KPI cards, charts, and tables | ● |
| Visualization builder | Build, manage, and reuse charts, tables, maps, and KPI panels | ● |
| Dashboard templates | Prebuilt and reusable templates for common SOC, NOC, and executive views | ● |
| Export | Export result tables to Excel/CSV and PDF | ● |
| Real-time updates | Live refresh and streaming updates for alerts, rules, and operational views | ● |
| Index management | Index inventory, health, statistics, and retention controls | ● |
| Platform health | Cluster, agent, ingestion, and detection health at a glance | ● |
| API monitor | Request volume, latency, status, and error monitoring | ● |
| Service monitor | Service and scheduled-job health with history | ● |
| Capacity | Capacity view for events, storage, agents, and platform resources | ● |

### 03 · Detection engineering and rules

| Capability | What it delivers | |
|---|---|---|
| Built-in detection library | Broad out-of-the-box coverage for operating systems, cloud, identity, network, and applications | ● |
| Custom rule builder | Visual rule creation with conditions, logic groups, priority, tags, and groups | ● |
| Condition operators | Equals, contains, regular expression, starts with, ends with, greater/less than, in-list, exists, and negation | ● |
| Rule modes | Pass-through, override, correlate, and match-only evaluation | ● |
| Correlation | Frequency, timeframe, threshold, and multi-event correlation with summary alerts | ● |
| Composite keys | Correlate on multiple fields, including normalized entities such as user, host, and source IP | ● |
| Entity-aware rules | Rules evaluate normalized entities so the same identity or address is tracked across sources | ● |
| Suppression | Per-rule suppression with field, logic, conditions, duration, and maximum suppression | ● |
| Rule groups | Reusable groups and group-based rule management | ● |
| Asset rules | Scope rules to assets, groups, or environments | ● |
| Rule versioning | Version history and one-click rollback | ● |
| Rule recycle bin | Deleted rules are retained and can be restored with their previous definition | ● |
| Import and export | Import/export rule definitions; merge and synchronize rule sets | ● |
| Duplicate detection | Detect conflicting or duplicate rules before publication | ● |
| Rule push and distribution | Push and synchronize rule sets to enforcement points | ● |
| Rule testing | Test one rule, evaluate all rules, batch-evaluate, and preview match behavior | ● |
| Rule health | Match counts, trigger statistics, trend charts, and health states such as working, too specific, over-constrained, no match, or disabled | ● |
| Diagnostics | Explain why a rule did or did not match | ● |
| AI detection gaps | Identify undecoded and no-rule event clusters and receive a suggested rule, severity, MITRE mapping, confidence, and rationale | ● |
| Decoder management | Create, edit, test, import, and export decoders | ● |
| Rule guide | In-product guidance, examples, and field references for rule authoring | ● |
| MITRE ATT&CK | Technique and tactic mapping with coverage views | ● |
| Compliance mapping | Rule and alert mapping to compliance frameworks | ● |

### 04 · UEBA, machine learning, and AI

| Capability | What it delivers | |
|---|---|---|
| Entity baselining | Learn normal behavior per host, user, and IP address | ● |
| Novelty detection | Score new hours, rules, destinations, sources, and burst behavior | ● |
| Cross-source correlation | Resolve the same user or IP across endpoint, network, cloud, WAF, and identity sources | ● |
| Incident fusion | Combine related signals into one incident per entity and window instead of duplicate alerts | ● |
| Risk scoring | Composite risk score with configurable severity bands and minimum-severity publication | ● |
| False-positive gate | Require real novelty, repeated evidence, and a valid entity before publishing an incident | ● |
| Evidence timeline | Original events, enriched context, process/user/path detail, and archive timeline | ● |
| Explainability | Risk contributions and a human-readable explanation for every incident | ● |
| Analyst feedback | True-positive/false-positive labeling that suppresses learned false positives and informs tuning | ● |
| Resource baselining | Host CPU, memory, disk, and network baselines with statistical anomaly detection | ● |
| Attack map | Visual attack and incident geography | ● |
| Asset intelligence | Asset normalization, ownership, service inventory, and criticality context | ● |
| ML incident workspace | KPIs, trends, AI analysis, kill-chain phase, MITRE tactic/technique, and false-positive reason | ● |
| AI-assisted analysis | Incident summaries, context, impact, and recommended next steps | ● |
| On-demand triage reports | Branded HTML/PDF/JSON triage reports grounded in incident facts | ◐ |
| AI usage governance | Token and usage tracking for AI-assisted features | ● |

### 05 · Threat intelligence

| Capability | What it delivers | |
|---|---|---|
| Central intelligence repository | Multi-million active indicator repository with historical observations | ● |
| Multi-source feeds | Commercial reputation, botnet C2, malware URL and phishing, spam and blocklist, national CERT, curated community, and analyst-submitted indicators | ● |
| Indicator types | IP, CIDR, domain, URL, MD5, SHA-1, and SHA-256 | ● |
| Scoring | Reputation, score, confidence, severity, tags, first/last seen, and source provenance | ● |
| Block versus detect | Separate block-eligible and detect-only tiers | ● |
| Allowlist precedence | Global and tenant allowlists always override malicious verdicts | ● |
| Block eligibility | Source approval, score/confidence thresholds, expiry, public-routable checks, broad-CIDR rejection, and CDN/cloud exclusions | ● |
| Real-time lookup | Local-first lookup with provider fallback and bounded response time | ● |
| Local caching | Offline-capable local indicator cache so enforcement survives a central intelligence outage | ● |
| GeoIP and ASN | Local geolocation and ASN enrichment without per-event provider calls | ● |
| DNS enrichment | PTR, A, AAAA, MX, NS, TXT, and CNAME context with caching | ● |
| SIEM matching | Native rule matching against local block and detect lists | ● |
| WAF synchronization | Publish block-eligible indicators to UniShield WAF; detect-only indicators never enter the block list | ◐ |
| Retention | Historical observations retained beyond indicator expiry; expiry only disables lookup | ● |
| Analyst workflow | Manual indicators, verdict review, and false-positive feedback | ● |

### 06 · Security operations and incident response

| Capability | What it delivers | |
|---|---|---|
| Security overview | Estate-wide security posture, severity mix, trends, and top risks | ● |
| Security events | Search, filter, and triage normalized security events | ● |
| Incident management | Incident queue, severity, agent, rule, description, time range, search, and event detail | ● |
| ML incidents | Behavioral incidents with AI analysis and kill-chain context | ● |
| Process lineage | Process ancestry and execution timelines for investigations | ● |
| Authentication monitoring | Failed and successful authentication, brute force, account changes, and privileged access | ● |
| Vulnerability detection | CVE findings by severity, asset, and exposure | ● |
| Malware detection | Malware events, file reputation, and affected assets | ● |
| File integrity monitoring | File and directory change detection with before/after context | ● |
| Device management | Agent and device inventory, status, and health | ● |
| Windows and endpoint security | Windows event, logon, process, and endpoint security analysis | ● |
| WAF console | WAF policy, events, and enforcement visibility from the SIEM console | ◐ |
| Alert analysis | Automated context, impact, MITRE mapping, and recommended actions for alert types | ● |
| Investigation context | Related events, entities, threat intelligence, and asset context in one view | ● |
| Ticketing | Create and queue service-desk tickets from alert rules | ● |
| SOAR and active response | Approval-gated automated containment, including time-bound IP blocking and auto-release | ◐ |
| Evidence handling | Raw event JSON, exports, and on-demand triage reports | ● |
| DFIR integration | Optional endpoint triage and forensic artifact collection integration | ◐ |

### 07 · Network operations and NetFlow

| Capability | What it delivers | |
|---|---|---|
| NOC overview | At-a-glance health for devices, alerts, flows, traps, and data freshness | ◐ |
| Infrastructure health | Device and interface deep dive with CPU, memory, disk, temperature, load, sessions, and errors | ◐ |
| Asset inventory | SNMP-discovered hardware identity, model, serial, firmware, uptime, and interfaces | ◐ |
| Down-time monitoring | ICMP, HTTP, HTTPS, and TCP probes with interval, timeout, degraded latency, TLS expiry, and availability | ◐ |
| NetFlow collection | NetFlow v5/v9/IPFIX ingestion with five-tuple, bytes, packets, protocol, ISP, country, reputation, and intelligence | ◐ |
| Flow analytics | Traffic timeline, top talkers, protocol mix, conversations, and bandwidth trends | ◐ |
| Sankey | Visual traffic paths between sources, destinations, and services | ◐ |
| Threat communications | Flow-based detection of communications with malicious or suspicious endpoints | ◐ |
| Flow inspector | Per-flow detail with raw records and enrichment | ◐ |
| Behavioral flow analysis | Suspicious traffic patterns, scanners, and unusual protocols or ports | ◐ |
| Standalone deployment | NOC and NetFlow can run without the full SIEM | ◐ |

### 08 · Cloud and SaaS posture

| Capability | What it delivers | |
|---|---|---|
| CSPM overview | Consolidated cloud posture and findings | ◐ |
| AWS | Account, service, and configuration posture | ◐ |
| GCP | Project, service, and configuration posture | ◐ |
| GitHub | Organization, repository, and security posture | ◐ |
| Microsoft 365 | Tenant audit, security, and collaboration activity | ◐ |
| Microsoft Graph | Graph-based identity and activity telemetry | ◐ |
| Container workloads | Image, runtime, and workload posture | ◐ |
| Compliance mapping | Cloud findings mapped to frameworks and controls | ◐ |

### 09 · Compliance and frameworks

| Capability | What it delivers | |
|---|---|---|
| Compliance overview | Cross-framework posture and control coverage | ● |
| PCI DSS | Cardholder-data controls, logging, file integrity, access, and alerting evidence | ● |
| HIPAA | Access, audit, integrity, and incident-response controls | ● |
| GDPR | Access, audit, breach detection, retention, and data-subject context | ● |
| TSC | Trust Services Criteria monitoring and evidence | ● |
| NIST 800-53 | Control-family mapping and monitoring | ● |
| CIS Benchmark | Benchmark posture and findings | ● |
| MITRE ATT&CK | Technique coverage and detection mapping | ● |
| Audit evidence | Audit logs, event exports, and report views | ● |
| Retention alignment | Configurable retention to support evidence windows | ● |

### 10 · SOAR, alerting, and automated response

| Capability | What it delivers | |
|---|---|---|
| Playbook orchestration | Detections can trigger multi-step playbooks across email, webhook, firewall, endpoint, identity, network, and ticketing actions | ● |
| Human-in-the-loop approval | Any action can require analyst confirmation before execution; low-risk actions can auto-fire | ● |
| Approval request | Branded approval request with alert context, affected asset, source, target, and requested action | ● |
| Signed approval links | Time-limited, tamper-proof approval tokens with signature and expiry validation | ● |
| Identity-aware approval | Approval links are protected by identity-aware access control to stop link scanners and unauthorized execution | ● |
| Approval timeout | Pending actions auto-cancel after a configurable approval window | ● |
| Edge firewall containment | Block a source IP or range at the network edge, with the inverse action stored for rollback | ◐ |
| Host firewall containment | Apply a time-bound host firewall block on the affected endpoint, with automatic release | ● |
| Endpoint actions | Restart a service, run a response command, or trigger an endpoint containment action | ◐ |
| Identity actions | Disable a directory account or revoke access through an identity integration | ◐ |
| Network actions | Shut down a switch port or apply a network access change | ◐ |
| Notification actions | Send email, chat, or webhook notifications as part of a playbook | ● |
| Ticketing actions | Create, queue, delay, send, cancel, retry, and track service-desk tickets | ● |
| Auto-release and rollback | Time-bound actions release automatically; actions with a defined inverse can be rolled back | ● |
| Playbook audit trail | Every request, approval, denial, execution, failure, expiry, and rollback is recorded | ● |
| Scoped automation identity | Automation uses a least-privilege identity limited to the specific response action | ● |
| Integration testing | Test notification, webhook, and ticket paths before production | ● |
| Alert manager | Central rules, recipients, suppressions, schedules, and delivery history | ● |
| Alert rules | Conditions, severity range, schedule, frequency, and daily caps | ● |
| Recipients | Individual, group, and default routing | ● |
| Suppression rules | Field-based and condition-based suppression with duration | ● |
| Delivery history | Every attempt with status, detail, and resend | ● |
| Email | Branded email notifications | ● |
| Webhook | Signed webhook delivery to external systems | ● |
| Service-desk ticketing | Ticket creation, queueing, and send/cancel controls | ● |
| Notification testing | Test email, webhook, and ticket delivery before production | ● |
| Delivery controls | Deduplication, cooldown, frequency, daily limits, and schedule windows | ● |

#### Reference playbook: RDP brute-force containment

```text
Detection: 10 failed RDP logons from one source in 60 seconds
   │
   ▼
Playbook trigger: severity + rule match
   │
   ▼
Enrichment: source IP, target user, affected host, asset context
   │
   ▼
Approval request: branded email with alert context and signed link
   │
   ├── No approval or expired ──► action cancelled and audited
   │
   ▼
Identity-aware approval: analyst authenticates and confirms
   │
   ▼
Action: host firewall block for 5 minutes
   │
   ▼
Confirmation: analyst receives the execution result
   │
   ▼
Auto-release: firewall rule removed after 300 seconds
```

#### Playbook examples

| Playbook | Trigger | Action | Safety controls |
|---|---|---|---|
| RDP brute-force containment | Repeated RDP failures from one source | Host firewall block with automatic release | Approval, time-bound, confirmation |
| Malicious IP containment | Threat-intelligence or high-severity alert | Edge firewall block | Approval, inverse action, rollback |
| Compromised account response | Identity or credential-access incident | Disable directory account | Approval, audit trail |
| Network port containment | Port abuse, rogue device, or network alert | Shut down switch port | Approval, audit trail |
| Service recovery | Service or availability alert | Restart service | Optional auto-fire or approval |
| High-severity notification | Any critical detection | Email, chat, webhook, and ticket | Routing, deduplication, daily caps |

#### SOAR safety controls

- Human-in-the-loop by default for destructive or high-impact actions.
- Configurable approval timeout with automatic cancellation.
- Signed, time-limited approval tokens with signature and expiry validation.
- Identity-aware approval that prevents link scanners and unauthorized execution.
- Least-privilege automation identities scoped to the specific response action.
- Time-bound actions with automatic release.
- Inverse action and rollback where the target integration supports it.
- Allowlist, target-scope, and severity checks before execution.
- Notification and integration testing before production use.
- Full audit trail for requests, approvals, denials, executions, failures, expiries, and rollbacks.
- Secret rotation for automation credentials and approval-signing keys.

> **Deployment note:** SOAR actions depend on the target integration, permissions, and approval policy. The reference RDP brute-force playbook is deployed and tested end-to-end.

### 11 · Dashboards, visualization, and reporting

| Capability | What it delivers | |
|---|---|---|
| Custom dashboards | Build role-specific SOC, NOC, compliance, and executive views | ● |
| Visualization library | Charts, tables, KPIs, maps, Sankey, and timeline panels | ● |
| Reusable templates | Save and reuse dashboard and visualization templates | ● |
| Dashboard folders | Folders, categories, starring, duplicate, bulk actions, and organization | ● |
| Search exports | Excel/CSV and PDF export from result tables | ● |
| Triage reports | On-demand branded HTML/PDF/JSON incident reports | ◐ |
| Print and PDF | Browser print and PDF output for dashboards and tables | ● |
| White-label branding | Logo, theme, colors, and appearance controls | ● |

### 12 · Administration, security, and governance

| Capability | What it delivers | |
|---|---|---|
| Role-based access control | Roles, permissions, and feature-level access control | ● |
| Multi-factor authentication | Authenticator-app multi-factor authentication | ● |
| User lifecycle | Provision, role change, password change, session invalidation, and delete guards | ● |
| User profile | Self-service profile, password change, and preferences | ● |
| Access control | Permission mapping and least-privilege administration | ● |
| Audit logs | Login, MFA, administrative changes, and security-relevant actions | ● |
| AI usage governance | Token and usage tracking for AI features | ● |
| Appearance | White-label theme and branding | ● |
| Data source administration | Connections, mappings, and active-source control | ● |
| Default filters | Configurable default filters and saved view preferences | ● |
| API monitor | API request, latency, and error visibility | ● |
| Service monitor | Service and scheduled-job health | ● |
| Capacity management | Events, storage, agents, and platform capacity | ● |
| Secure terminal | Role-restricted web-based terminal for authorized administrators | ◐ |
| Platform API | REST API for search, aggregation, rules, alerting, users, and data sources | ● |
| Session security | Session invalidation and secure console access | ● |

### 13 · Platform operations and scale

| Capability | What it delivers | |
|---|---|---|
| Deployment | Self-hosted, private cloud, managed service, MSSP, and standalone NOC | ● |
| Sizing | Reference profiles from department to enterprise; validate against events per second, retention, and query load | ● |
| Retention | Configurable hot and warm retention with lifecycle controls | ● |
| Backup and restore | Configuration, rule, and data backup with restore procedures | ● |
| Scale-out | Distributed collection and horizontal analytics and storage scaling | ● |
| Resilience | Health monitoring, automatic service recovery, replay and reconciliation, and dead-letter handling | ● |
| Upgrade and rollback | Versioned upgrades with configuration and rule rollback | ● |
| Multi-environment | Separate lab, production, and customer environments with controlled data paths | ● |
| White-label and MSSP | Branded console and dedicated per-customer deployments | ● |
| Data sovereignty | On-premises or in-country deployment options | ● |
| Security hardening | Least-privilege service accounts, network segmentation, and encrypted transport | ● |
| API-first integration | Integrate with SIEM, SOAR, ticketing, and custom workflows through REST | ● |

---

## MITRE ATT&CK alignment

| Tactic | Representative UniShield 360 coverage |
|---|---|
| **Reconnaissance** | Scanner and reconnaissance detection, network flow anomalies, authentication probing |
| **Resource Development** | Threat-intelligence indicators, malicious URL/domain/hash reputation |
| **Initial Access** | Brute force, malicious authentication, exploit-related vulnerability context, WAF events |
| **Execution** | Process lineage, command-line and script telemetry, malware events, behavioral anomalies |
| **Persistence** | File integrity, service and scheduled-task changes, account and configuration changes |
| **Privilege Escalation** | Privilege changes, administrative activity, identity anomalies |
| **Defense Evasion** | Log tampering, file integrity changes, suspicious process behavior |
| **Credential Access** | Credential-access patterns, authentication anomalies, privileged logon activity |
| **Discovery** | Enumeration, scanner behavior, unusual network and identity activity |
| **Lateral Movement** | Remote logon and remote-service activity, cross-host user and IP correlation |
| **Collection** | File activity, identity and collaboration events, evidence timelines |
| **Command and Control** | Threat-intelligence matches, network threat communications, suspicious flow behavior |
| **Exfiltration** | Cloud collaboration and bulk-download events, flow volume and destination anomalies |
| **Impact** | Malware, destructive activity, availability and down-time events |

*Coverage depends on the telemetry collected, rules enabled, and threat-intelligence sources subscribed. The MITRE view in the product shows the live mapping; this table is an illustrative summary.*

---

## Compliance alignment

| Framework | How UniShield 360 SIEM supports it |
|---|---|
| **PCI DSS** | Centralized logging, file integrity monitoring, access control, audit logs, vulnerability and malware evidence, alerting, retention |
| **HIPAA** | Access and audit controls, integrity monitoring, incident detection and response evidence, retention |
| **GDPR** | Access control, audit trails, breach detection, retention management, investigation context |
| **TSC / SOC 2** | Security monitoring, access governance, change detection, availability and incident evidence |
| **NIST 800-53** | Audit and accountability, access control, incident response, system integrity, configuration monitoring |
| **CIS Benchmark** | Benchmark posture dashboards and configuration findings |
| **MITRE ATT&CK** | Technique coverage, detection mapping, and incident context |

*Compliance statements describe control alignment, not certification. Formal PCI DSS, SOC 2, HIPAA, or ISO attestations require separate audit.*

---

## Scope and limitations

- UniShield 360 SIEM is a detection and response platform. It complements—but does not replace—endpoint protection, network firewalls, identity governance, data-loss prevention, and secure development.
- Detection quality depends on the telemetry collected, rules enabled, baselines matured, and threat-intelligence sources subscribed.
- Behavioral analytics require a learning period before entity baselines are mature; cold-start entities are learned rather than alerted.
- Encrypted payloads, business-logic defects, and activity inside applications may require additional instrumentation or application-layer controls.
- Threat-intelligence verdicts are decision support, not absolute truth; allowlists and analyst review remain essential.
- AI-assisted analysis is designed to accelerate triage and must be validated by an analyst before action.
- Performance and retention depend on event mix, parsing complexity, enrichment policy, query concurrency, and hardware. Benchmark before capacity commitments.
- Third-party feed and integration availability, licensing, and quotas are outside UniShield 360's control.
- Automated containment requires the relevant response integration, permissions, and approval policy; availability varies by deployment.

---

## Next steps

- **Telemetry assessment** — inventory sources, event volumes, retention, and integration requirements.
- **Proof of value** — deploy a focused scope and validate detections, dashboards, and response workflows against real telemetry.
- **Deployment plan** — agree architecture, sizing, onboarding sequence, success criteria, and operating model.

## About UniShield 360

UniShield 360 builds integrated security operations software for enterprises, regulated organizations, and managed security providers. The UniShield 360 platform combines SIEM, UEBA, network operations, cloud posture, threat intelligence, compliance, and response automation in one operating model, with deployment options that keep customer data under customer control.

## Engagement options

| Option | Description |
|---|---|
| **Self-hosted** | Customer operates UniShield 360 SIEM on-premises or in a private cloud. |
| **Managed SIEM** | UniShield 360 operates, tunes, monitors, and reports on the platform as a managed service. |
| **MSSP / white-label** | Branded console and dedicated per-customer deployments for managed security providers. |
| **NOC / NetFlow add-on** | Network operations, SNMP, availability, and flow analytics alongside or without the SIEM. |
| **SOAR add-on** | Approval-gated containment, active response, and automated response playbooks. |
| **Enterprise** | Custom onboarding, telemetry assessment, rule tuning, deployment engineering, and support. |

**Contact:** your UniShield 360 representative · **Product:** https://unishield360.com

---

*UniShield 360 SIEM datasheet · Release 2026.11 · Specifications subject to change. © 2026 UniShield 360. All rights reserved.*
