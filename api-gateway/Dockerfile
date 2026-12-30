# api-gateway/Dockerfile
FROM nginx:stable-alpine

# The official image renders /etc/nginx/templates/*.template with envsubst at
# start-up. NGINX_RESOLVER defaults to the AWS VPC resolver used on ECS Fargate;
# docker-compose overrides it with Docker's embedded DNS server.
ENV NGINX_RESOLVER=169.254.169.253 \
    API_RATE_LIMIT=100r/m \
    NGINX_ENVSUBST_OUTPUT_DIR=/etc/nginx \
    NGINX_ENVSUBST_FILTER="NGINX_RESOLVER|API_RATE_LIMIT"

COPY nginx.conf /etc/nginx/templates/nginx.conf.template

EXPOSE 80
