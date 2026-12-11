from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from api.dependencies.auth import get_current_employee
from database.models.company import Employee
from database.session import get_session
from repositories.instruction_repository import InstructionRepository
from schemas.incubator import InstructionResponse
from services.incubator.incubation_plan import instruction_summary

router = APIRouter(prefix="/instructions", tags=["Instructions"])

repository = InstructionRepository()


@router.get("/", response_model=list[InstructionResponse])
async def get_instructions(
    employee: Employee = Depends(get_current_employee),
    session: AsyncSession = Depends(get_session),
):
    instructions = await repository.get_all_instructions(
        session=session,
        company_id=employee.company_id,
    )
    return [instruction_summary(item) for item in instructions]
