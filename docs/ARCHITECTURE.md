# Architecture Specification: oengo-web

> **Domain:** Commerce/Frontend  
> **Status:** APPROVED & ACTIVE  
> **Classification:** Enterprise Architecture Baseline  

## 1. Domain Purpose & Responsibilities
Responsive web application portal for the OENGO on-demand marketplace

## 2. Architectural Boundaries & Invariants
- **Single Responsibility:** oengo-web manages exclusively its bounded context.
- **Data Sovereignty:** Exclusively owns its datastore (db_oengo_web). Zero cross-service database access.
- **Inter-service Communication:** Strictly via REST/gRPC synchronous APIs or CloudEvents asynchronous message bus.
- **Secret Management:** Dynamically fetched via Vault; zero static credentials.

## 3. Component Architecture & Data Flow
```mermaid
flowchart LR
    Client["Client / API Gateway"] -->|"REST / gRPC"| Service["oengo-web"]
    Service -->|"Read/Write"| DB[("Private Datastore")]
    Service -->|"CloudEvents"| Kafka["Kafka / NATS Event Bus"]
```
