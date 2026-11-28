from pydantic import BaseModel


class LoginRequest(BaseModel):
    reg_no: str
    password: str
    captcha_code: int
    session_token: str


class OtpRequest(BaseModel):
    mobile_no: str


class ResetPasswordRequest(BaseModel):
    mobile_no: str
    otp_code: str
    new_password: str
    session_token: str
