#!/usr/bin/env bash
set -euo pipefail

# Called after azure/login in the target subscription. Infra owns environments and RBAC;
# this script owns the docs apps, the MCP server app and their revisions, including their first
# deployment. The MCP server app deploys through the prod mode with its own port, replica
# ceiling and settings (merge.yml).
mode="${1:?Usage: docs-container-app.sh prod|preview|teardown|origin-preview}"
: "${APP:?Set APP}"
: "${RESOURCE_GROUP:?Set RESOURCE_GROUP}"
case "$mode" in
  prod|preview) ;;
  teardown|origin-preview) : "${PR:?Set PR}" ;;
  *) echo "Unknown deployment mode: $mode" >&2; exit 1 ;;
esac

# origin-preview prints the origin a preview will serve, before the image is built: the docs
# build bakes it in as DOCS_ORIGIN (the root Dockerfile) for absolute og:image URLs. It reads
# the environment's default domain rather than the app's FQDN, because the first deploy builds
# the image before the app exists. A preview is its `pr-<n>` label URL,
# `<app>---pr-<n>.<domain>`, the same URL the preview mode reports. Production has no origin
# mode: its public domain sits in front of the internal environment, so merge.yml states it.
if [[ "$mode" == origin-preview ]]; then
  : "${ENVIRONMENT:?Set ENVIRONMENT}"
  # `az containerapp create --environment` takes a name in this resource group or a resource ID.
  if [[ "$ENVIRONMENT" == /subscriptions/* ]]; then
    environment_args=(--ids "$ENVIRONMENT")
  else
    environment_args=(--name "$ENVIRONMENT" --resource-group "$RESOURCE_GROUP")
  fi
  domain=$(az containerapp env show "${environment_args[@]}" \
    --query properties.defaultDomain --output tsv --only-show-errors)
  if [[ -z "$domain" ]]; then
    echo "Container Apps environment $ENVIRONMENT reported no default domain." >&2
    exit 1
  fi
  echo "https://${APP}---pr-${PR}.${domain}"
  exit 0
fi

# A successful list with no match means absent. Auth, network and missing-RG errors fail
# the job instead of being mistaken for an app that needs creating.
find_app() {
  az containerapp list --resource-group "$RESOURCE_GROUP" \
    --query "[?name == '${APP}'].name" --output tsv --only-show-errors
}

# Every PR's preview shares one app, and Container Apps rejects a change while another one is
# provisioning it (409 ContainerAppOperationInProgress) or holds its lock (409
# ContainerAppLockConflict). A run can start between our provisioning check and any later
# change, so each change waits out that rejection, bounded to about four minutes. A rejected
# change applied nothing, and each `az` change re-reads the app before writing it, so
# repeating it is safe. Any other error fails at once.
# A caller that passes `--also-retry TEXT MESSAGE` before the `az` arguments also waits out an
# error containing TEXT. Both kinds of error then share 30 attempts instead of 24: 29 waits of 5
# to 15 seconds, about five minutes on average. When TEXT is still the error after the last
# attempt, `change_app` prints MESSAGE followed by the attempt count. CHANGE_APP_ATTEMPTS and
# CHANGE_APP_RETRY_ATTEMPTS override the two budgets; the deploy workflows set neither, and the
# script's test sets them so an exhausted budget costs a few attempts.
change_app() {
  local also_retry="" give_up="" attempts="${CHANGE_APP_ATTEMPTS:-24}" attempt error status exhausted
  if [[ "$1" == --also-retry ]]; then
    also_retry="$2"
    give_up="$3"
    attempts="${CHANGE_APP_RETRY_ATTEMPTS:-30}"
    shift 3
  fi
  if [[ ! "$attempts" =~ ^[1-9][0-9]*$ ]]; then
    echo "A retry budget must be a positive whole number, not '$attempts'." >&2
    return 2
  fi
  for ((attempt = 1; ; attempt++)); do
    if error=$(az "$@" 2>&1); then
      return 0
    else
      status=$?
    fi
    echo "$error" >&2
    if [[ -n "$also_retry" && "$error" == *"$also_retry"* ]]; then
      exhausted="$give_up after $attempts attempts."
    elif [[ "$error" == *ContainerAppOperationInProgress* || "$error" == *ContainerAppLockConflict* ]]; then
      exhausted="Gave up after another operation kept the app busy."
    else
      return "$status"
    fi
    if [[ "$attempt" -eq "$attempts" ]]; then
      echo "$exhausted" >&2
      return "$status"
    fi
    # Jitter keeps runs that waited on the same operation from colliding again.
    sleep $((5 + RANDOM % 11))
  done
}

retire_pr_revisions() {
  local keep="$1" revisions revision
  revisions=$(az containerapp revision list \
    --name "$APP" --resource-group "$RESOURCE_GROUP" \
    --query "[?properties.active].name" \
    --output tsv --only-show-errors)
  while IFS= read -r revision; do
    if [[ "$revision" == "${APP}--pr-${PR}-"* && "$revision" != "$keep" ]]; then
      change_app containerapp revision deactivate \
        --name "$APP" --resource-group "$RESOURCE_GROUP" --revision "$revision" \
        --output none --only-show-errors
    fi
  done <<< "$revisions"
}

existing=$(find_app)
if [[ "$mode" == teardown ]]; then
  if [[ -z "$existing" ]]; then
    echo "No preview app exists; nothing to remove."
    exit 0
  fi
  label=$(az containerapp show --name "$APP" --resource-group "$RESOURCE_GROUP" \
    --query "properties.configuration.ingress.traffic[?label == 'pr-${PR}'].label" \
    --output tsv --only-show-errors)
  if [[ -n "$label" ]]; then
    change_app containerapp revision label remove \
      --name "$APP" --resource-group "$RESOURCE_GROUP" --label "pr-${PR}" \
      --output none --only-show-errors
  fi
  retire_pr_revisions ""
  exit 0
fi

: "${IMAGE:?Set IMAGE}"
: "${ENVIRONMENT:?Set ENVIRONMENT}"
: "${REGISTRY:?Set REGISTRY}"
: "${MANAGED_IDENTITY_ID:?Set MANAGED_IDENTITY_ID}"
: "${SUFFIX:?Set SUFFIX}"
# The docs apps listen on 3000 and scale to three replicas. The port reaches the app only when
# this script creates it.
target_port="${TARGET_PORT:-3000}"
max_replicas="${MAX_REPLICAS:-3}"
# ENV_VARS holds the app's settings as `NAME=value` words separated by spaces. A create sets
# them, and an update replaces the app's settings with them, so a changed value and a removed
# name both reach an app that already exists. An empty ENV_VARS leaves the settings alone.
create_env_args=()
update_env_args=()
if [[ -n "${ENV_VARS:-}" ]]; then
  read -r -a env_vars <<< "$ENV_VARS"
  create_env_args=(--env-vars "${env_vars[@]}")
  update_env_args=(--replace-env-vars "${env_vars[@]}")
fi
revision_mode=single
min_replicas=1
create_suffix="$SUFFIX"
if [[ "$mode" == preview ]]; then
  : "${PR:?Set PR}"
  revision_mode=multiple
  min_replicas=0
  create_suffix=bootstrap
fi
# A caller that sets MAX_REPLICAS gets its replica range on every update as well, so an app
# that someone created or rescaled by hand returns to it. The docs apps set none, and their
# updates leave the scale alone.
update_scale_args=()
if [[ -n "${MAX_REPLICAS:-}" ]]; then
  update_scale_args=(--min-replicas "$min_replicas" --max-replicas "$max_replicas")
fi

created=false
if [[ -z "$existing" ]]; then
  if az containerapp create \
    --name "$APP" --resource-group "$RESOURCE_GROUP" \
    --environment "$ENVIRONMENT" --image "$IMAGE" \
    --user-assigned "$MANAGED_IDENTITY_ID" \
    --registry-server "${REGISTRY}.azurecr.io" --registry-identity "$MANAGED_IDENTITY_ID" \
    --ingress external --target-port "$target_port" \
    --revisions-mode "$revision_mode" --revision-suffix "$create_suffix" \
    --min-replicas "$min_replicas" --max-replicas "$max_replicas" \
    --scale-rule-name http --scale-rule-type http --scale-rule-http-concurrency 50 \
    ${create_env_args[@]+"${create_env_args[@]}"} \
    --output none --only-show-errors; then
    created=true
  else
    status=$?
    # Another PR can create the shared app after our list. Only proceed if it now exists;
    # the original create error stays visible, and provisioning must settle before updating.
    existing=$(find_app)
    if [[ -z "$existing" ]]; then
      exit "$status"
    fi
  fi
fi

# A cancelled first run or a concurrent creator can leave provisioning in progress.
# Bound the wait to five minutes rather than updating an unfinished app.
for attempt in {1..30}; do
  state=$(az containerapp show --name "$APP" --resource-group "$RESOURCE_GROUP" \
    --query properties.provisioningState --output tsv --only-show-errors)
  case "$state" in
    Succeeded) break ;;
    InProgress|Updating|Waiting|Accepted)
      if [[ "$attempt" -eq 30 ]]; then
        echo "Timed out waiting for app provisioning." >&2
        exit 1
      fi
      sleep 10 ;;
    Failed|Canceled)
      # An existing app can retain a working revision after a failed rollout. Let an
      # update repair it, but do not publish a preview after our first creation failed.
      if [[ "$created" == true ]]; then
        echo "App provisioning did not succeed: $state" >&2
        exit 1
      fi
      break ;;
    *) echo "App provisioning did not succeed: $state" >&2; exit 1 ;;
  esac
done

if [[ "$mode" == preview ]]; then
  # Labels route independently of these weights. A permanent revision receives default
  # traffic, so replacing or closing a PR never removes the app's default traffic target.
  # Repeat this on redeploy to recover if the first run stopped before pinning traffic.
  change_app containerapp ingress traffic set \
    --name "$APP" --resource-group "$RESOURCE_GROUP" \
    --revision-weight "${APP}--bootstrap=100" --output none --only-show-errors
fi

# Production's create already deployed this suffix. Updating it again would reuse a name.
if [[ "$mode" == preview || "$created" == false ]]; then
  change_app containerapp update --name "$APP" --resource-group "$RESOURCE_GROUP" \
    --image "$IMAGE" --revision-suffix "$SUFFIX" \
    ${update_env_args[@]+"${update_env_args[@]}"} \
    ${update_scale_args[@]+"${update_scale_args[@]}"} \
    --output none --only-show-errors
fi

# With REQUIRE_HEALTHY=true the job fails unless Container Apps reports the new revision healthy
# within 30 polls, ten seconds apart. Nothing outside the environment can ask the app itself,
# because the production environment is internal. A poll that fails counts as not healthy yet,
# so one refused request does not fail a deploy that worked.
if [[ "$mode" == prod && "${REQUIRE_HEALTHY:-false}" == true ]]; then
  revision="${APP}--${SUFFIX}"
  health=""
  for attempt in {1..30}; do
    health=$(az containerapp revision show \
      --name "$APP" --resource-group "$RESOURCE_GROUP" --revision "$revision" \
      --query properties.healthState --output tsv --only-show-errors) || health=""
    if [[ "$health" == Healthy ]]; then
      echo "Revision $revision is healthy."
      break
    fi
    if [[ "$attempt" -eq 30 ]]; then
      echo "Revision $revision did not report healthy in 30 polls: ${health:-no state}." >&2
      exit 1
    fi
    sleep 10
  done
fi

if [[ "$mode" == preview ]]; then
  revision="${APP}--${SUFFIX}"
  # `update` can return before Azure serves the new revision by name, and `revision label add`
  # fails with "is not a valid revision name" whenever its own lookup of the revision fails, so
  # the label add waits out that error too.
  change_app --also-retry "is not a valid revision name" \
    "Revision $revision from the update was not found for labeling" \
    containerapp revision label add \
    --name "$APP" --resource-group "$RESOURCE_GROUP" \
    --revision "$revision" --label "pr-${PR}" --yes --output none --only-show-errors
  retire_pr_revisions "$revision"
  fqdn=$(az containerapp show --name "$APP" --resource-group "$RESOURCE_GROUP" \
    --query properties.configuration.ingress.fqdn --output tsv --only-show-errors)
  echo "url=https://${APP}---pr-${PR}.${fqdn#*.}" >> "${GITHUB_OUTPUT:?Set GITHUB_OUTPUT}"
  echo "revision=${revision}" >> "$GITHUB_OUTPUT"
fi
