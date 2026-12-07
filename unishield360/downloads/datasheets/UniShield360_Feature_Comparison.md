# UniShield 360 — Feature Comparison

## Base Solution vs. Full Solution (with AI/ML Incident Management)

**Release:** 2026.11 · **Comparison basis:** UniShield 360 SIEM product feature set
**Legend:** ✅ Available · ❌ Not available

> Both columns are the same UniShield 360 platform. The **only** difference is the **AI/ML Incident Management** capability set. Every other capability is identical in both editions.

---

## Summary

| Metric | Value |
|---|---|
| Consolidated features compared | 58 |
| Available without AI/ML Incident Management | 47 |
| AI/ML Incident Management-only features | 11 |
| Available in full solution | 58 |

---

## 1. Collection and Integrations

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 1.1 | Endpoint, agentless and API collection | Cross-platform agents plus syslog, API polling, and file-based ingestion | ✅ | ✅ |
| 1.2 | Network telemetry | NetFlow v5/v9/IPFIX collection, SNMP polling and trap receiver | ✅ | ✅ |
| 1.3 | Cloud, SaaS and container connectors | Microsoft 365, Microsoft Graph, AWS, GCP, GitHub, and container telemetry | ✅ | ✅ |
| 1.4 | Security tool, vulnerability and identity feeds | WAF, firewall, IDS/IPS, antivirus, CVE, and authentication telemetry | ✅ | ✅ |
| 1.5 | Parsing, normalization and enrichment | Decoders, canonical schema, entity extraction, asset/identity/geo/DNS/TI context, and noise reduction | ✅ | ✅ |
| 1.6 | Reliable ingestion, retention and scale-out | Checkpointing, retry, replay, reconciliation, retention controls, and distributed collectors | ✅ | ✅ |

---

## 2. Search, Analytics and Visibility

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 2.1 | Raw event viewer and search | Full-text and field-level search with include/exclude and surrounding-event context | ✅ | ✅ |
| 2.2 | Saved searches and threat hunting | Reusable queries, field exploration, and entity pivots | ✅ | ✅ |
| 2.3 | Aggregations, dashboards and visualizations | Terms, histograms, top values, custom panels, templates, and reusable charts | ✅ | ✅ |
| 2.4 | Geo map, exports and platform health | Source/destination geography, CSV/Excel/PDF export, index and cluster health | ✅ | ✅ |

---

## 3. Detection Engineering and Rules

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 3.1 | Built-in detection library | Out-of-the-box coverage across operating systems, cloud, identity, network, and applications | ✅ | ✅ |
| 3.2 | Custom rule builder | Conditions, operators, logic groups, priority, tags, and rule modes | ✅ | ✅ |
| 3.3 | Multi-event correlation | Frequency, timeframe, threshold, composite keys, and entity-aware matching | ✅ | ✅ |
| 3.4 | Rule tuning and scoping | Suppression, rule groups, and asset-scoped rules | ✅ | ✅ |
| 3.5 | Rule lifecycle, testing and health | Versioning, rollback, recycle bin, import/export, push, duplicate detection, testing, and diagnostics | ✅ | ✅ |
| 3.6 | MITRE ATT&CK and compliance mapping | Technique/tactic coverage and rule-to-framework mapping | ✅ | ✅ |
| 3.7 | AI detection gap analysis | Identifies undecoded/no-rule event clusters and suggests rule, severity, MITRE mapping, confidence, and rationale | ❌ | ✅ |

---

## 4. AI/ML Incident Management

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 4.1 | UEBA baselining and anomaly detection | Learns normal host/user/IP behavior and flags novel hours, rules, destinations, sources, bursts, and resource anomalies | ❌ | ✅ |
| 4.2 | Cross-source entity correlation | Resolves the same user or IP across endpoint, network, cloud, WAF, and identity sources | ❌ | ✅ |
| 4.3 | Incident fusion and risk scoring | Combines related signals into one incident per entity and window, with composite risk and severity bands | ❌ | ✅ |
| 4.4 | False-positive gate | Requires real novelty, repeated evidence, and a valid entity before publishing an incident | ❌ | ✅ |
| 4.5 | ML incident workspace and analytics | Behavioral incident queue with KPIs, trends, severity mix, risk distribution, heatmap, top hosts, and attack map | ❌ | ✅ |
| 4.6 | AI-assisted analysis | Incident summary, context, impact, recommended actions, and grounded AI Analysis v2 with confidence and evidence references | ❌ | ✅ |
| 4.7 | Kill chain and evidence timeline | Attack progression by ATT&CK lane plus original events, trigger evidence, count integrity, and provenance | ❌ | ✅ |
| 4.8 | Case management and analyst feedback | Status, assigned analyst, investigation notes, and TP/FP/benign/infra labeling with learned suppression | ❌ | ✅ |
| 4.9 | Incident MITRE and threat-intel context | AI-derived tactic and technique mapping plus threat-intelligence context on behavioral incidents | ❌ | ✅ |
| 4.10 | AI triage reports | On-demand branded HTML, PDF, and JSON reports grounded in incident facts | ❌ | ✅ |

---

## 5. Threat Intelligence

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 5.1 | Multi-source TI repository | Commercial, botnet C2, malware/phishing, blocklist, CERT, and community feeds across IP, domain, URL, and hash indicators | ✅ | ✅ |
| 5.2 | Scoring, block/detect tiers and allowlists | Reputation, confidence, severity, provenance, block-eligible vs detect-only tiers, and allowlist precedence | ✅ | ✅ |
| 5.3 | Real-time lookup and offline cache | Local-first lookup with provider fallback and offline-capable enforcement | ✅ | ✅ |
| 5.4 | GeoIP, ASN and DNS enrichment | Local geolocation, ASN, and DNS context without per-event provider calls | ✅ | ✅ |
| 5.5 | SIEM matching, WAF sync and analyst workflow | Rule matching against block/detect lists, indicator publication to WAF, and verdict review | ✅ | ✅ |

---

## 6. Security Operations

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 6.1 | Security overview and event triage | Estate posture, severity mix, trends, and searchable normalized events | ✅ | ✅ |
| 6.2 | Standard incident management | Rule-based incident queue, severity, affected agent, rule, description, and event detail | ✅ | ✅ |
| 6.3 | Process lineage and investigation context | Process ancestry, execution timelines, related events, entities, threat intelligence, and asset context | ✅ | ✅ |
| 6.4 | Authentication, vulnerability, malware and FIM monitoring | Authentication anomalies, CVE findings, malware events, and file integrity changes | ✅ | ✅ |
| 6.5 | Device inventory and endpoint security | Agent/device health plus Windows event, logon, process, and endpoint analysis | ✅ | ✅ |
| 6.6 | WAF console and alert analysis | WAF policy/event visibility and automated context, impact, MITRE mapping, and recommended actions | ✅ | ✅ |
| 6.7 | Ticketing and evidence handling | Service-desk ticket creation plus raw event JSON, exports, and investigation evidence | ✅ | ✅ |

---

## 7. SOAR and Alerting

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 7.1 | Playbook orchestration | Multi-step playbooks across email, webhook, firewall, endpoint, identity, network, and ticketing actions | ✅ | ✅ |
| 7.2 | Human-in-the-loop approval | Branded approval requests with signed, time-limited, identity-aware links and automatic timeout | ✅ | ✅ |
| 7.3 | Automated containment actions | Edge/host firewall blocks, endpoint actions, identity disable, and switch-port shutdown | ✅ | ✅ |
| 7.4 | Auto-release, rollback and audit trail | Time-bound actions release automatically; inverse actions roll back; every step is audited | ✅ | ✅ |
| 7.5 | Alert manager and multi-channel delivery | Rules, recipients, suppressions, schedules, delivery history, branded email, webhooks, ticketing, dedup, and cooldown | ✅ | ✅ |

---

## 8. NOC and NetFlow

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 8.1 | NOC overview and infrastructure health | Device/interface CPU, memory, disk, temperature, load, sessions, and error health | ✅ | ✅ |
| 8.2 | Asset inventory and down-time monitoring | SNMP-discovered hardware inventory plus ICMP/HTTP/HTTPS/TCP probes with latency and TLS-expiry checks | ✅ | ✅ |
| 8.3 | NetFlow collection and analytics | NetFlow v5/v9/IPFIX ingestion, top talkers, protocol mix, conversations, and bandwidth trends | ✅ | ✅ |
| 8.4 | Traffic paths, flow inspector and threat communications | Sankey traffic paths, per-flow detail, and detection of malicious or suspicious endpoint communications | ✅ | ✅ |

---

## 9. Cloud and Compliance

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 9.1 | Cloud and SaaS posture (CSPM) | AWS, GCP, GitHub, Microsoft 365, Microsoft Graph, and container posture | ✅ | ✅ |
| 9.2 | Compliance frameworks | PCI DSS, HIPAA, GDPR, TSC (SOC 2), NIST 800-53, and CIS Benchmark views | ✅ | ✅ |
| 9.3 | Cloud compliance and MITRE coverage | Cloud findings mapped to controls plus MITRE ATT&CK technique coverage | ✅ | ✅ |
| 9.4 | Audit evidence and retention | Audit logs, event exports, report views, and retention aligned to evidence windows | ✅ | ✅ |

---

## 10. Administration and Platform

| # | Feature | What it delivers | Without AI/ML Incident Mgmt | Full Solution |
|---|---|---|---|---|
| 10.1 | RBAC and MFA | Role/feature permissions and authenticator-app multi-factor authentication | ✅ | ✅ |
| 10.2 | User lifecycle, session security and audit logs | Provisioning, role/password changes, session invalidation, and security-relevant audit trails | ✅ | ✅ |
| 10.3 | Data source management and REST API | Connection/mapping administration, active-source switching, and platform API access | ✅ | ✅ |
| 10.4 | White-label branding | Logo, theme, colors, and appearance controls | ✅ | ✅ |
| 10.5 | Deployment, scale-out and data sovereignty | Self-hosted, private cloud, managed, MSSP, hybrid, distributed collectors, and in-country deployment | ✅ | ✅ |
| 10.6 | Backup, resilience and upgrade | Configuration/data backup and restore, health monitoring, service recovery, and versioned upgrade/rollback | ✅ | ✅ |

---

## Key differences at a glance

| Capability area | Without AI/ML Incident Management | With AI/ML Incident Management |
|---|---|---|
| Collection, parsing, enrichment, and retention | ✅ | ✅ |
| Search, dashboards, visualization, and exports | ✅ | ✅ |
| Rule-based detection, correlation, tuning, and health | ✅ | ✅ |
| Threat intelligence, block/detect, lookup, and WAF sync | ✅ | ✅ |
| Security operations, standard incidents, triage, and SOAR | ✅ | ✅ |
| NOC, SNMP, down-time monitoring, and NetFlow | ✅ | ✅ |
| CSPM, compliance frameworks, and audit evidence | ✅ | ✅ |
| UEBA baselining and behavioral anomaly detection | ❌ | ✅ |
| Incident fusion, risk scoring, and false-positive gate | ❌ | ✅ |
| AI-assisted analysis, grounded AI Analysis v2, and triage reports | ❌ | ✅ |
| Kill chain, evidence timeline, case management, and analyst feedback | ❌ | ✅ |
| AI detection gaps, attack map, and incident MITRE/TI context | ❌ | ✅ |

---

*UniShield 360 feature comparison · Release 2026.11 · Specifications subject to change.*
