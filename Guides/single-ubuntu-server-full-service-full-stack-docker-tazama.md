<!-- SPDX-License-Identifier: Apache-2.0 -->

<a id="top"></a>

# Tazama Stack on a single Ubuntu server

## Table of Contents <!-- omit in toc -->

- [Introduction](#introduction)
- [1. Create the server](#1-create-the-server)
- [2. Install Docker Engine and the Compose plugin](#2-install-docker-engine-and-the-compose-plugin)
- [3. Install Git, Node.js and Newman](#3-install-git-nodejs-and-newman)
- [4. Authenticate Docker with the GitHub Container Registry](#4-authenticate-docker-with-the-github-container-registry)
- [5. Deploy Tazama](#5-deploy-tazama)
- [6. Access the services from your workstation](#6-access-the-services-from-your-workstation)
- [7. Load the private configuration](#7-load-the-private-configuration)

## Introduction

This guide covers the steps that are specific to running the Tazama Stack on a single Ubuntu Virtual Machine (VM) on any cloud provider or on-premise host. The deployment itself is documented in the [`tazama-stack` repository](https://github.com/tazama-lf/tazama-stack), and this guide hands over to the [core stack README](https://github.com/tazama-lf/tazama-stack/blob/dev/core/README.md) once the server is ready.

> [!WARNING]
> The Tazama Stack is intended for demonstration, exploration and testing only. For production deployments, see the Helm-based installation guides listed in the [`tazama-stack` README](https://github.com/tazama-lf/tazama-stack/blob/dev/README.md).

## 1. Create the server

Create an Ubuntu VM with your provider of choice. As a sizing reference, the `tazama-stack` AWS deployment runs the core stack on a `t3.xlarge` instance (4 vCPU, 16 GiB RAM) with a 50 GB root volume.

Allow inbound SSH (port `22`) only. Section 6 uses SSH tunnels to reach the Tazama services, so the database, messaging and console ports never need to be exposed to the internet.

Connect to the server over SSH and update the system. Run all commands in the rest of this guide in that SSH session unless stated otherwise.

```bash
sudo apt update && sudo apt upgrade -y
```

<div style="text-align: right"><a href="#top">Top</a></div>

## 2. Install Docker Engine and the Compose plugin

The Tazama launcher scripts run `docker compose` (Compose v2), so install Docker Engine with the Compose plugin by following the official [Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/) guide. The standalone `docker-compose` binary (Compose v1) is not supported.

Verify the installation:

```bash
docker --version
docker compose version
```

Add your user to the `docker` group so that Docker commands do not need `sudo`, then start a new shell for the group change to take effect:

```bash
sudo usermod -aG docker $USER
newgrp docker
```

<div style="text-align: right"><a href="#top">Top</a></div>

## 3. Install Git, Node.js and Newman

Install Git:

```bash
sudo apt install -y git
```

Newman runs the end-to-end test collections. Install a current Node.js LTS release by following the [Node.js download instructions](https://nodejs.org/en/download) for Linux, because the `nodejs` package in older Ubuntu releases may be too old for Newman. Then install Newman:

```bash
sudo npm install -g newman
newman --version
```

<div style="text-align: right"><a href="#top">Top</a></div>

## 4. Authenticate Docker with the GitHub Container Registry

Create a GitHub Personal Access Token (PAT) with the `read:packages` permission, then log Docker in to the GitHub Container Registry (`ghcr.io`):

```bash
docker login ghcr.io -u <your-github-username>
```

Paste the token at the password prompt. Entering the token at the prompt keeps the token out of your shell history, and Docker stores the credential for later image pulls. Repeat the login whenever the token expires or is rotated.

<div style="text-align: right"><a href="#top">Top</a></div>

## 5. Deploy Tazama

Clone the repository:

```bash
git clone https://github.com/tazama-lf/tazama-stack -b main
```

Replace `main` with `dev` to deploy the latest unreleased features.

Create the core secrets file and fill in every `[required]` key, as described in [section 6 of the `tazama-stack` README](https://github.com/tazama-lf/tazama-stack/blob/dev/README.md#6-secrets):

```bash
cd tazama-stack/core
cp secrets.env.template secrets.env
```

Start the launcher and follow the menu:

```bash
chmod +x tazama-core.sh
./tazama-core.sh
```

Select option `3` (Full-service) for the deployment with all Tazama rule processors. The [core stack README](https://github.com/tazama-lf/tazama-stack/blob/dev/core/README.md) describes every menu option, the optional add-ons and the end-to-end Newman tests.

<div style="text-align: right"><a href="#top">Top</a></div>

## 6. Access the services from your workstation

Forward the ports you need over SSH from your workstation instead of opening them on the server. For example, the following command forwards the TMS API, the Admin Service API and the Hasura console:

```bash
ssh -L 5000:localhost:5000 -L 5100:localhost:5100 -L 6100:localhost:6100 <user>@<server-address>
```

While the tunnel is open, the services are available on `localhost` on your workstation. Commonly used ports:

| Service | Port |
|---|---|
| Transaction Monitoring Service (TMS) API | `5000` |
| Admin Service API | `5100` |
| Authentication Service API | `3020` |
| Keycloak console | `8080` |
| Hasura console | `6100` |
| pgAdmin | `5050` |
| PostgreSQL | `15432` |
| NATS | `14222` |
| Demo UI | `3011` |

Keycloak must be reached on `localhost`, and an SSH tunnel satisfies that requirement. The Demo UI is also configured for `localhost` by default and works through a tunnel without changes.

<div style="text-align: right"><a href="#top">Top</a></div>

## 7. Load the private configuration

Members of the Tazama `frmscoe` organization can replace the default full-service configuration with the private rule and typology configuration. Follow the "Manual post-deployment system configuration" appendix in the [core stack README](https://github.com/tazama-lf/tazama-stack/blob/dev/core/README.md#manual-post-deployment-system-configuration).

The configuration collection runs in the Postman App, not in Newman, so run the collection on your workstation with SSH tunnels open for the services that your Postman environment points at, for example the Hasura console on `6100`.

After loading the configuration, restart the Event Director, Typology Processor and Event Adjudicator so that the processors read the new network map. Use option 1 in the launcher's Docker utilities menu, or run:

```bash
docker restart event-director typology-processor event-adjudicator
```

<div style="text-align: right"><a href="#top">Top</a></div>
