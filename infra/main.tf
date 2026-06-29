# =============================================================================
# K-TOON Platform — AWS Infrastructure (Phase 0)
# Global Webtoon/Entertainment Platform with Solana Token Economy
# =============================================================================
#
# Architecture Overview:
#   VPC (Multi-AZ) → ALB → ECS Fargate (Auto-Scaling)
#                  → Aurora PostgreSQL (Private)
#                  → ElastiCache Redis (Private)
#   S3 → CloudFront (OAC) → Global Edge
# =============================================================================

terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # 원격 상태 관리 — 프로덕션 적용 시 활성화
  # backend "s3" {
  #   bucket         = "ktoon-terraform-state"
  #   key            = "infra/terraform.tfstate"
  #   region         = "ap-northeast-2"
  #   dynamodb_table = "ktoon-terraform-locks"
  #   encrypt        = true
  # }
}

# ─────────────────────────────────────────────────────────────────────────────
# Variables
# ─────────────────────────────────────────────────────────────────────────────

variable "project" {
  description = "프로젝트 이름 (리소스 네이밍 프리픽스)"
  type        = string
  default     = "ktoon"
}

variable "environment" {
  description = "배포 환경 (dev / staging / prod)"
  type        = string
  default     = "prod"
}

variable "aws_region" {
  description = "기본 AWS 리전 (서울)"
  type        = string
  default     = "ap-northeast-2"
}

variable "vpc_cidr" {
  description = "VPC CIDR 블록"
  type        = string
  default     = "10.0.0.0/16"
}

variable "az_count" {
  description = "사용할 가용 영역(AZ) 수"
  type        = number
  default     = 2
}

variable "db_instance_class" {
  description = "Aurora PostgreSQL 인스턴스 클래스"
  type        = string
  default     = "db.r6g.large"
}

variable "redis_node_type" {
  description = "ElastiCache Redis 노드 타입"
  type        = string
  default     = "cache.r6g.large"
}

variable "db_master_username" {
  description = "Aurora 마스터 사용자 이름"
  type        = string
  default     = "ktoon_admin"
  sensitive   = true
}

variable "db_master_password" {
  description = "Aurora 마스터 비밀번호 — Secrets Manager 연동 권장"
  type        = string
  sensitive   = true
}

variable "container_image" {
  description = "ECS 태스크에 사용할 컨테이너 이미지 URI"
  type        = string
  default     = "000000000000.dkr.ecr.ap-northeast-2.amazonaws.com/ktoon-api:latest"
}

variable "container_port" {
  description = "NestJS 앱 컨테이너 포트"
  type        = number
  default     = 3000
}

# ─────────────────────────────────────────────────────────────────────────────
# Provider
# ─────────────────────────────────────────────────────────────────────────────

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

# CloudFront는 us-east-1 리전에서만 ACM 인증서를 참조할 수 있음
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}

# ─────────────────────────────────────────────────────────────────────────────
# Data Sources
# ─────────────────────────────────────────────────────────────────────────────

# 현재 리전의 가용 영역 목록 조회
data "aws_availability_zones" "available" {
  state = "available"
}

# ═════════════════════════════════════════════════════════════════════════════
# 1. NETWORK — VPC, Subnets, NAT, Internet Gateway
# ═════════════════════════════════════════════════════════════════════════════

# --- VPC: 전체 네트워크의 논리적 격리 경계 ---
resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = { Name = "${var.project}-${var.environment}-vpc" }
}

# --- Internet Gateway: VPC ↔ 인터넷 통신의 관문 ---
resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${var.project}-${var.environment}-igw" }
}

# --- Public Subnets: ALB, NAT Gateway 배치 (Multi-AZ) ---
resource "aws_subnet" "public" {
  count                   = var.az_count
  vpc_id                  = aws_vpc.main.id
  cidr_block              = cidrsubnet(var.vpc_cidr, 8, count.index)
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = true

  tags = {
    Name = "${var.project}-${var.environment}-public-${count.index}"
    Tier = "public"
  }
}

# --- Private Subnets: ECS Tasks, Aurora, Redis 배치 (Multi-AZ) ---
resource "aws_subnet" "private" {
  count             = var.az_count
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.vpc_cidr, 8, count.index + 100)
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name = "${var.project}-${var.environment}-private-${count.index}"
    Tier = "private"
  }
}

# --- Elastic IP: NAT Gateway에 할당할 고정 IP ---
resource "aws_eip" "nat" {
  count  = var.az_count
  domain = "vpc"
  tags   = { Name = "${var.project}-${var.environment}-nat-eip-${count.index}" }
}

# --- NAT Gateway: Private Subnet → 인터넷 아웃바운드 (AZ별 고가용성) ---
resource "aws_nat_gateway" "main" {
  count         = var.az_count
  allocation_id = aws_eip.nat[count.index].id
  subnet_id     = aws_subnet.public[count.index].id

  tags = { Name = "${var.project}-${var.environment}-nat-${count.index}" }
  depends_on = [aws_internet_gateway.main]
}

# --- Public Route Table: 0.0.0.0/0 → IGW ---
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${var.project}-${var.environment}-public-rt" }
}

resource "aws_route" "public_internet" {
  route_table_id         = aws_route_table.public.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.main.id
}

resource "aws_route_table_association" "public" {
  count          = var.az_count
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

# --- Private Route Tables: 0.0.0.0/0 → NAT (AZ별) ---
resource "aws_route_table" "private" {
  count  = var.az_count
  vpc_id = aws_vpc.main.id
  tags   = { Name = "${var.project}-${var.environment}-private-rt-${count.index}" }
}

resource "aws_route" "private_nat" {
  count                  = var.az_count
  route_table_id         = aws_route_table.private[count.index].id
  destination_cidr_block = "0.0.0.0/0"
  nat_gateway_id         = aws_nat_gateway.main[count.index].id
}

resource "aws_route_table_association" "private" {
  count          = var.az_count
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private[count.index].id
}

# ═════════════════════════════════════════════════════════════════════════════
# 2. SECURITY GROUPS
# ═════════════════════════════════════════════════════════════════════════════

# --- ALB 보안 그룹: 외부 HTTP/HTTPS 트래픽만 허용 ---
resource "aws_security_group" "alb" {
  name_prefix = "${var.project}-alb-"
  vpc_id      = aws_vpc.main.id
  description = "ALB - Allow inbound HTTP/HTTPS from the internet"

  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project}-${var.environment}-alb-sg" }

  lifecycle { create_before_destroy = true }
}

# --- ECS 보안 그룹: ALB로부터의 트래픽만 허용 ---
resource "aws_security_group" "ecs" {
  name_prefix = "${var.project}-ecs-"
  vpc_id      = aws_vpc.main.id
  description = "ECS Tasks - Allow traffic only from ALB"

  ingress {
    description     = "From ALB"
    from_port       = var.container_port
    to_port         = var.container_port
    protocol        = "tcp"
    security_groups = [aws_security_group.alb.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project}-${var.environment}-ecs-sg" }

  lifecycle { create_before_destroy = true }
}

# --- Aurora 보안 그룹: ECS 태스크로부터의 PostgreSQL 포트만 허용 ---
resource "aws_security_group" "aurora" {
  name_prefix = "${var.project}-aurora-"
  vpc_id      = aws_vpc.main.id
  description = "Aurora PostgreSQL - Allow traffic only from ECS tasks"

  ingress {
    description     = "PostgreSQL from ECS"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.ecs.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project}-${var.environment}-aurora-sg" }

  lifecycle { create_before_destroy = true }
}

# --- Redis 보안 그룹: ECS 태스크로부터의 Redis 포트만 허용 ---
resource "aws_security_group" "redis" {
  name_prefix = "${var.project}-redis-"
  vpc_id      = aws_vpc.main.id
  description = "ElastiCache Redis - Allow traffic only from ECS tasks"

  ingress {
    description     = "Redis from ECS"
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [aws_security_group.ecs.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project}-${var.environment}-redis-sg" }

  lifecycle { create_before_destroy = true }
}

# ═════════════════════════════════════════════════════════════════════════════
# 3. COMPUTE — ECS Fargate + ALB (Auto-Scaling)
# ═════════════════════════════════════════════════════════════════════════════

# --- ECS 클러스터: Fargate 기반 서버리스 컨테이너 오케스트레이션 ---
resource "aws_ecs_cluster" "main" {
  name = "${var.project}-${var.environment}-cluster"

  setting {
    name  = "containerInsights"
    value = "enabled"   # CloudWatch Container Insights로 모니터링
  }

  tags = { Name = "${var.project}-${var.environment}-cluster" }
}

# --- CloudWatch 로그 그룹: ECS 컨테이너 로그 수집 ---
resource "aws_cloudwatch_log_group" "ecs" {
  name              = "/ecs/${var.project}-${var.environment}"
  retention_in_days = 30

  tags = { Name = "${var.project}-${var.environment}-ecs-logs" }
}

# --- ECS 태스크 실행 역할: ECR 이미지 풀 & CloudWatch 로그 전송 ---
resource "aws_iam_role" "ecs_task_execution" {
  name = "${var.project}-${var.environment}-ecs-task-execution"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
    }]
  })

  tags = { Name = "${var.project}-${var.environment}-ecs-task-execution-role" }
}

resource "aws_iam_role_policy_attachment" "ecs_task_execution" {
  role       = aws_iam_role.ecs_task_execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

# --- ECS 태스크 역할: 애플리케이션이 AWS 서비스(S3 등)에 접근할 때 사용 ---
resource "aws_iam_role" "ecs_task" {
  name = "${var.project}-${var.environment}-ecs-task"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action    = "sts:AssumeRole"
      Effect    = "Allow"
      Principal = { Service = "ecs-tasks.amazonaws.com" }
    }]
  })

  tags = { Name = "${var.project}-${var.environment}-ecs-task-role" }
}

# --- ECS 태스크 정의: NestJS API 컨테이너 사양 ---
resource "aws_ecs_task_definition" "api" {
  family                   = "${var.project}-${var.environment}-api"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "512"      # 0.5 vCPU
  memory                   = "1024"     # 1 GB
  execution_role_arn       = aws_iam_role.ecs_task_execution.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([{
    name      = "${var.project}-api"
    image     = var.container_image
    essential = true

    portMappings = [{
      containerPort = var.container_port
      protocol      = "tcp"
    }]

    environment = [
      { name = "NODE_ENV",     value = var.environment },
      { name = "PORT",         value = tostring(var.container_port) },
      { name = "DATABASE_URL", value = "postgresql://${var.db_master_username}:${var.db_master_password}@${aws_rds_cluster.main.endpoint}:5432/${var.project}" },
      { name = "REDIS_URL",    value = "redis://${aws_elasticache_replication_group.main.primary_endpoint_address}:6379" },
    ]

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.ecs.name
        "awslogs-region"        = var.aws_region
        "awslogs-stream-prefix" = "api"
      }
    }
  }])

  tags = { Name = "${var.project}-${var.environment}-api-task" }
}

# --- ALB: 글로벌 HTTP 트래픽 수신 및 ECS로 라우팅 ---
resource "aws_lb" "main" {
  name               = "${var.project}-${var.environment}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = aws_subnet.public[*].id

  # 액세스 로그 활성화 (S3 버킷 별도 생성 필요)
  # access_logs {
  #   bucket  = aws_s3_bucket.alb_logs.id
  #   prefix  = "alb"
  #   enabled = true
  # }

  tags = { Name = "${var.project}-${var.environment}-alb" }
}

# --- ALB Target Group: ECS 태스크 헬스체크 & 트래픽 분배 ---
resource "aws_lb_target_group" "api" {
  name        = "${var.project}-${var.environment}-api-tg"
  port        = var.container_port
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "ip"   # Fargate awsvpc 모드에서는 ip 타입 필수

  health_check {
    enabled             = true
    path                = "/health"
    port                = "traffic-port"
    healthy_threshold   = 2
    unhealthy_threshold = 3
    timeout             = 5
    interval            = 30
    matcher             = "200"
  }

  tags = { Name = "${var.project}-${var.environment}-api-tg" }
}

# --- ALB Listener: HTTP 80 → Target Group (프로덕션 시 443 HTTPS 전환) ---
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.api.arn
  }

  tags = { Name = "${var.project}-${var.environment}-http-listener" }
}

# --- ECS Service: Fargate 태스크를 ALB 뒤에서 실행 ---
resource "aws_ecs_service" "api" {
  name            = "${var.project}-${var.environment}-api"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count   = 2   # Multi-AZ 고가용성
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = aws_subnet.private[*].id
    security_groups  = [aws_security_group.ecs.id]
    assign_public_ip = false   # Private Subnet — NAT 경유
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name   = "${var.project}-api"
    container_port   = var.container_port
  }

  # 배포 전략: Rolling Update
  deployment_maximum_percent         = 200
  deployment_minimum_healthy_percent = 100

  depends_on = [aws_lb_listener.http]

  tags = { Name = "${var.project}-${var.environment}-api-service" }
}

# --- Auto Scaling: CPU/메모리 기반 ECS 태스크 수 자동 조절 ---
resource "aws_appautoscaling_target" "ecs" {
  max_capacity       = 20    # 트래픽 급증 시 최대 20개 태스크
  min_capacity       = 2     # 평시 최소 2개 (Multi-AZ)
  resource_id        = "service/${aws_ecs_cluster.main.name}/${aws_ecs_service.api.name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
}

# CPU 사용률 70% 초과 시 스케일 아웃
resource "aws_appautoscaling_policy" "ecs_cpu" {
  name               = "${var.project}-${var.environment}-cpu-scaling"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.ecs.resource_id
  scalable_dimension = aws_appautoscaling_target.ecs.scalable_dimension
  service_namespace  = aws_appautoscaling_target.ecs.service_namespace

  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
    target_value       = 70.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}

# 메모리 사용률 80% 초과 시 스케일 아웃
resource "aws_appautoscaling_policy" "ecs_memory" {
  name               = "${var.project}-${var.environment}-memory-scaling"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.ecs.resource_id
  scalable_dimension = aws_appautoscaling_target.ecs.scalable_dimension
  service_namespace  = aws_appautoscaling_target.ecs.service_namespace

  target_tracking_scaling_policy_configuration {
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageMemoryUtilization"
    }
    target_value       = 80.0
    scale_in_cooldown  = 300
    scale_out_cooldown = 60
  }
}

# ═════════════════════════════════════════════════════════════════════════════
# 4. DATABASE — Amazon Aurora PostgreSQL (Private Subnet)
# ═════════════════════════════════════════════════════════════════════════════

# --- DB 서브넷 그룹: Aurora를 Private Subnet에 배치 ---
resource "aws_db_subnet_group" "main" {
  name       = "${var.project}-${var.environment}-db-subnet"
  subnet_ids = aws_subnet.private[*].id

  tags = { Name = "${var.project}-${var.environment}-db-subnet-group" }
}

# --- Aurora 클러스터: PostgreSQL 16 호환, Multi-AZ 자동 Failover ---
resource "aws_rds_cluster" "main" {
  cluster_identifier     = "${var.project}-${var.environment}-aurora"
  engine                 = "aurora-postgresql"
  engine_version         = "16.1"
  database_name          = var.project
  master_username        = var.db_master_username
  master_password        = var.db_master_password
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.aurora.id]

  # 보안 설정
  storage_encrypted = true              # 저장 데이터 AES-256 암호화
  deletion_protection = true            # 실수 삭제 방지

  # 백업 설정
  backup_retention_period = 7           # 7일 자동 백업
  preferred_backup_window = "03:00-04:00"

  # 유지보수 윈도우
  preferred_maintenance_window = "sun:04:00-sun:05:00"

  skip_final_snapshot = false
  final_snapshot_identifier = "${var.project}-${var.environment}-final-snapshot"

  tags = { Name = "${var.project}-${var.environment}-aurora-cluster" }
}

# --- Aurora 인스턴스: Writer(기본) + Reader(읽기 전용 복제본) ---
resource "aws_rds_cluster_instance" "main" {
  count              = 2   # 1 Writer + 1 Reader
  identifier         = "${var.project}-${var.environment}-aurora-${count.index}"
  cluster_identifier = aws_rds_cluster.main.id
  instance_class     = var.db_instance_class
  engine             = aws_rds_cluster.main.engine
  engine_version     = aws_rds_cluster.main.engine_version

  # Performance Insights 활성화 (쿼리 성능 모니터링)
  performance_insights_enabled = true

  tags = { Name = "${var.project}-${var.environment}-aurora-instance-${count.index}" }
}

# ═════════════════════════════════════════════════════════════════════════════
# 5. CACHE — Amazon ElastiCache Redis (Private Subnet)
#    용도: 실시간 랭킹, Rate Limiting, 세션 관리
# ═════════════════════════════════════════════════════════════════════════════

# --- Redis 서브넷 그룹: Private Subnet에 배치 ---
resource "aws_elasticache_subnet_group" "main" {
  name       = "${var.project}-${var.environment}-redis-subnet"
  subnet_ids = aws_subnet.private[*].id

  tags = { Name = "${var.project}-${var.environment}-redis-subnet-group" }
}

# --- Redis Replication Group: Multi-AZ 자동 Failover, 저장 암호화 ---
resource "aws_elasticache_replication_group" "main" {
  replication_group_id = "${var.project}-${var.environment}-redis"
  description          = "K-TOON Redis - Ranking, Rate Limiting, Session Cache"

  engine               = "redis"
  engine_version       = "7.1"
  node_type            = var.redis_node_type
  num_cache_clusters   = 2   # Primary + 1 Replica (Multi-AZ)
  port                 = 6379

  subnet_group_name    = aws_elasticache_subnet_group.main.name
  security_group_ids   = [aws_security_group.redis.id]

  # 고가용성
  automatic_failover_enabled = true
  multi_az_enabled           = true

  # 보안: 전송 중 암호화(TLS) + 저장 데이터 암호화
  transit_encryption_enabled = true
  at_rest_encryption_enabled = true

  # 유지보수
  maintenance_window         = "sun:05:00-sun:06:00"
  snapshot_retention_limit   = 3
  snapshot_window            = "02:00-03:00"

  tags = { Name = "${var.project}-${var.environment}-redis" }
}

# ═════════════════════════════════════════════════════════════════════════════
# 6. STORAGE & CDN — S3 + CloudFront (OAC 적용)
#    용도: 웹툰 이미지 원본/분할 렌더링 조각 저장 + 글로벌 엣지 배포
# ═════════════════════════════════════════════════════════════════════════════

# --- S3 버킷: 웹툰 이미지 원본 및 분할 조각 저장소 ---
resource "aws_s3_bucket" "webtoon_assets" {
  bucket = "${var.project}-${var.environment}-webtoon-assets"

  tags = { Name = "${var.project}-${var.environment}-webtoon-assets" }
}

# S3 버전 관리: 원본 이미지 실수 삭제 방지
resource "aws_s3_bucket_versioning" "webtoon_assets" {
  bucket = aws_s3_bucket.webtoon_assets.id
  versioning_configuration {
    status = "Enabled"
  }
}

# S3 서버 측 암호화: AES-256 기본 암호화
resource "aws_s3_bucket_server_side_encryption_configuration" "webtoon_assets" {
  bucket = aws_s3_bucket.webtoon_assets.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# S3 퍼블릭 액세스 차단: 모든 퍼블릭 액세스를 원천 차단
resource "aws_s3_bucket_public_access_block" "webtoon_assets" {
  bucket = aws_s3_bucket.webtoon_assets.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# S3 CORS 설정: 웹 클라이언트에서 이미지 로딩 허용
resource "aws_s3_bucket_cors_configuration" "webtoon_assets" {
  bucket = aws_s3_bucket.webtoon_assets.id

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "HEAD"]
    allowed_origins = ["*"]   # 프로덕션에서는 도메인 제한 필수
    max_age_seconds = 3600
  }
}

# --- CloudFront OAC: S3에 대한 안전한 Origin Access Control ---
resource "aws_cloudfront_origin_access_control" "s3_oac" {
  name                              = "${var.project}-${var.environment}-s3-oac"
  description                       = "OAC for K-TOON webtoon assets S3 bucket"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# --- CloudFront Distribution: 글로벌 엣지 CDN ---
resource "aws_cloudfront_distribution" "webtoon_cdn" {
  comment             = "K-TOON Webtoon Assets CDN (Global)"
  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = ""
  price_class         = "PriceClass_All"   # 모든 글로벌 엣지 활용

  # S3 Origin (OAC 적용)
  origin {
    domain_name              = aws_s3_bucket.webtoon_assets.bucket_regional_domain_name
    origin_id                = "S3-${aws_s3_bucket.webtoon_assets.id}"
    origin_access_control_id = aws_cloudfront_origin_access_control.s3_oac.id
  }

  default_cache_behavior {
    allowed_methods  = ["GET", "HEAD", "OPTIONS"]
    cached_methods   = ["GET", "HEAD"]
    target_origin_id = "S3-${aws_s3_bucket.webtoon_assets.id}"

    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }

    viewer_protocol_policy = "redirect-to-https"   # HTTPS 강제
    min_ttl                = 0
    default_ttl            = 86400      # 1일
    max_ttl                = 31536000   # 1년
    compress               = true       # Gzip/Brotli 자동 압축
  }

  # 지역 제한: 글로벌 서비스이므로 제한 없음
  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  # TLS 설정 (프로덕션에서는 커스텀 도메인 + ACM 인증서 적용)
  viewer_certificate {
    cloudfront_default_certificate = true
    # acm_certificate_arn      = aws_acm_certificate.cdn.arn
    # ssl_support_method       = "sni-only"
    # minimum_protocol_version = "TLSv1.2_2021"
  }

  tags = { Name = "${var.project}-${var.environment}-cdn" }
}

# --- S3 버킷 정책: CloudFront OAC에서만 S3 접근 허용 ---
resource "aws_s3_bucket_policy" "webtoon_assets_cdn" {
  bucket = aws_s3_bucket.webtoon_assets.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid       = "AllowCloudFrontOAC"
      Effect    = "Allow"
      Principal = { Service = "cloudfront.amazonaws.com" }
      Action    = "s3:GetObject"
      Resource  = "${aws_s3_bucket.webtoon_assets.arn}/*"
      Condition = {
        StringEquals = {
          "AWS:SourceArn" = aws_cloudfront_distribution.webtoon_cdn.arn
        }
      }
    }]
  })
}

# ═════════════════════════════════════════════════════════════════════════════
# 7. OUTPUTS — 다음 단계(NestJS API) 연동에 필요한 엔드포인트
# ═════════════════════════════════════════════════════════════════════════════

output "vpc_id" {
  description = "VPC ID"
  value       = aws_vpc.main.id
}

output "alb_dns_name" {
  description = "ALB DNS (API 엔드포인트)"
  value       = aws_lb.main.dns_name
}

output "aurora_writer_endpoint" {
  description = "Aurora PostgreSQL Writer 엔드포인트"
  value       = aws_rds_cluster.main.endpoint
  sensitive   = true
}

output "aurora_reader_endpoint" {
  description = "Aurora PostgreSQL Reader 엔드포인트 (읽기 분산)"
  value       = aws_rds_cluster.main.reader_endpoint
  sensitive   = true
}

output "redis_endpoint" {
  description = "ElastiCache Redis Primary 엔드포인트"
  value       = aws_elasticache_replication_group.main.primary_endpoint_address
  sensitive   = true
}

output "s3_bucket_name" {
  description = "웹툰 이미지 저장 S3 버킷명"
  value       = aws_s3_bucket.webtoon_assets.id
}

output "cloudfront_domain" {
  description = "CloudFront CDN 도메인 (이미지 서빙 URL)"
  value       = aws_cloudfront_distribution.webtoon_cdn.domain_name
}

output "ecs_cluster_name" {
  description = "ECS 클러스터 이름"
  value       = aws_ecs_cluster.main.name
}
