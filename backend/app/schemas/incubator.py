from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class PlanStep(BaseModel):
    day: int
    message: str
    parameters: dict = Field(default_factory=dict)
    finish: bool = False
    # Коли надійде нагадування (06:00 за Києвом); None — інкубація не йде
    at: datetime | None = None


class IncubatorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    # Інформація про інкубатор
    id: int
    device_code: str
    company_id: int
    number: int

    device_type: str
    capacity: int | None

    eggs_amount: int | None
    activated_at: datetime | None
    state: str
    instruction_id: int | None
    instruction_title: str | None = None

    # Поточні рекомендовані параметри
    parameters: dict = Field(default_factory=dict)

    # Прогрес інкубації
    duration_days: int | None = None
    current_day: int | None = None
    days_remaining: int | None = None
    estimated_end_at: datetime | None = None
    progress: float | None = None

    # План інкубації (день запуску = 0, як у нагадуваннях)
    instruction_day: int | None = None
    steps: list[PlanStep] = Field(default_factory=list)
    today_steps: list[PlanStep] = Field(default_factory=list)
    next_step: PlanStep | None = None


class InstructionResponse(BaseModel):
    id: int
    title: str
    duration_days: int | None
    steps_count: int
    start_parameters: dict = Field(default_factory=dict)
    valid: bool


class StartIncubationRequest(BaseModel):
    eggs_amount: int = Field(gt=0, le=100_000)
    instruction_id: int
